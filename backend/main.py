import os
import re
import shutil
import uuid
from typing import Optional
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from pdf_parser import extract_document_pages, get_full_text
from rag_engine import ask_notes, index_document
from exam_gen import (
    analyze_pyq_patterns,
    generate_cheat_sheet,
    generate_deep_pyq_analysis,
    generate_exam_paper,
    generate_flashcards,
    generate_mcqs,
)

app = FastAPI(title="ExamLab Study & Exam Studio")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "./uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

ALLOWED_EXTENSIONS = (".pdf", ".pptx", ".ppt")
MAX_NOTES_FILES = 10
MAX_PYQ_FILES = 5
MIN_PYQS_FOR_DEEP_ANALYSIS = 2
MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024  # 25 MB

DOCUMENTS: dict[str, dict] = {}
REFERENCE_PYQS: dict[str, dict] = {}


class AskRequest(BaseModel):
    question: str


class ExamRequest(BaseModel):
    doc_ids: Optional[list[str]] = None
    doc_id: Optional[str] = None
    exam_type: str = "Mid-Sem"
    pyq_ids: Optional[list[str]] = None
    pyq_id: Optional[str] = None


class MCQRequest(BaseModel):
    doc_ids: Optional[list[str]] = None
    doc_id: Optional[str] = None
    num_questions: int = 5
    pyq_ids: Optional[list[str]] = None


class FlashcardRequest(BaseModel):
    doc_ids: Optional[list[str]] = None
    doc_id: Optional[str] = None
    num_cards: int = 12
    pyq_ids: Optional[list[str]] = None


class PYQAnalyzeRequest(BaseModel):
    pyq_ids: list[str]
    doc_ids: Optional[list[str]] = None


class CheatSheetRequest(BaseModel):
    doc_ids: Optional[list[str]] = None
    doc_id: Optional[str] = None
    weak_topics: list[str]


def _extract_year_hint(filename: str, text: str) -> int:
    """Detects exam year (e.g., 2024, 2025, 2026) from filename first, then first page text."""
    fn_matches = re.findall(r"\b(202[0-9])\b", filename)
    if fn_matches:
        return max(int(y) for y in fn_matches)
    txt_matches = re.findall(r"\b(202[0-9])\b", text[:1200])
    if txt_matches:
        return max(int(y) for y in txt_matches)
    return 0


def _resolve_doc_ids(doc_ids: Optional[list[str]], doc_id: Optional[str]) -> list[str]:
    ids = list(doc_ids or [])
    if doc_id and doc_id not in ids:
        ids.append(doc_id)
    if not ids:
        raise HTTPException(status_code=400, detail="Please select at least one study material file.")
    if len(ids) > MAX_NOTES_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_NOTES_FILES} study material files allowed per request.",
        )
    return ids


def _build_combined_study_text(doc_ids: list[str], max_total_chars: int = 36000) -> str:
    valid_docs = [DOCUMENTS[did] for did in doc_ids if did in DOCUMENTS]
    if not valid_docs:
        raise HTTPException(
            status_code=404,
            detail="Selected study materials not found (server may have restarted). Please re-upload your files.",
        )

    per_doc_budget = max(3500, max_total_chars // len(valid_docs))
    sections = []
    for d in valid_docs:
        text = d["full_text"][:per_doc_budget]
        sections.append(f"=== STUDY MODULE: {d['filename']} ===\n{text}")

    return "\n\n".join(sections)


def _build_combined_pyq_text(
    pyq_ids: Optional[list[str]],
    pyq_id: Optional[str] = None,
    max_total_chars: int = 24000,
) -> Optional[str]:
    ids = list(pyq_ids or [])
    if pyq_id and pyq_id not in ids:
        ids.append(pyq_id)

    valid_pyqs = [REFERENCE_PYQS[pid] for pid in ids if pid in REFERENCE_PYQS]
    if not valid_pyqs:
        return None

    if len(valid_pyqs) > MAX_PYQ_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum {MAX_PYQ_FILES} past papers (PYQs) allowed per request.",
        )

    # Sort chronologically (oldest first, newest last) so recency weights increase monotonically
    sorted_pyqs = sorted(
        valid_pyqs,
        key=lambda p: (p.get("detected_year", 0), p.get("upload_order", 0)),
    )

    total = len(sorted_pyqs)
    per_pyq_budget = max(3500, max_total_chars // total)
    papers = []

    for idx, p in enumerate(sorted_pyqs):
        # Linear recency weight from 1.0x (oldest) to 2.0x (newest)
        weight = round(1.0 + (idx / max(1, total - 1)), 2) if total > 1 else 1.5
        year_label = str(p["detected_year"]) if p.get("detected_year") else "Year Undated"
        recency_tag = "MOST RECENT · HIGHEST WEIGHT" if idx == total - 1 and total > 1 else f"Weight {weight}x"
        papers.append(
            f"--- PAST PAPER [{year_label} | {recency_tag}]: {p['filename']} ---\n"
            f"{p['full_text'][:per_pyq_budget]}"
        )

    priority_directive = (
        f"IMPORTANT RECENCY-WEIGHTED PYQ DIRECTIVE ({total} Reference Past Papers Provided):\n"
        "1. Papers below are ordered from OLDEST to NEWEST with explicit recency weights (1.0x up to 2.0x).\n"
        "2. Give SIGNIFICANTLY HIGHER IMPORTANCE to topics, mark distributions, and question styles from the MOST RECENT papers.\n"
        "3. Combine recency with cross-paper repetition to identify high-probability exam patterns.\n\n"
    )
    return priority_directive + "\n\n".join(papers)


@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "documents_loaded": len(DOCUMENTS),
        "pyqs_loaded": len(REFERENCE_PYQS),
    }


@app.post("/reset")
def reset_session():
    DOCUMENTS.clear()
    REFERENCE_PYQS.clear()
    return {"status": "cleared"}


@app.post("/upload/notes")
async def upload_notes(file: UploadFile = File(...)):
    if len(DOCUMENTS) >= MAX_NOTES_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum limit of {MAX_NOTES_FILES} study material files reached. Remove an existing file before uploading more.",
        )

    if not file.filename or not file.filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="Only PDF (.pdf) and PowerPoint (.pptx, .ppt) files are supported.",
        )

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"'{file.filename}' exceeds the 25 MB maximum file size limit.",
        )
    await file.seek(0)

    doc_id = str(uuid.uuid4())[:8]
    save_path = os.path.join(UPLOAD_DIR, f"{doc_id}_{file.filename}")

    with open(save_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        pages = extract_document_pages(save_path)
    except Exception as exc:
        if os.path.exists(save_path):
            os.remove(save_path)
        raise HTTPException(status_code=400, detail=str(exc))

    if not pages:
        if os.path.exists(save_path):
            os.remove(save_path)
        raise HTTPException(status_code=400, detail=f"Could not extract readable text from '{file.filename}'.")

    num_chunks = index_document(doc_id, file.filename, pages)
    full_text = get_full_text(pages)

    DOCUMENTS[doc_id] = {
        "doc_id": doc_id,
        "filename": file.filename,
        "num_pages": len(pages),
        "num_chunks": num_chunks,
        "full_text": full_text,
    }

    return {
        "doc_id": doc_id,
        "filename": file.filename,
        "num_pages": len(pages),
        "num_chunks": num_chunks,
    }


@app.delete("/notes/{doc_id}")
def delete_notes(doc_id: str):
    if doc_id in DOCUMENTS:
        del DOCUMENTS[doc_id]
    return {"status": "deleted", "doc_id": doc_id}


@app.post("/upload/pyq")
async def upload_pyq(file: UploadFile = File(...)):
    if len(REFERENCE_PYQS) >= MAX_PYQ_FILES:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum limit of {MAX_PYQ_FILES} past papers (PYQs) reached. Remove an existing PYQ first.",
        )

    if not file.filename or not file.filename.lower().endswith(ALLOWED_EXTENSIONS):
        raise HTTPException(
            status_code=400,
            detail="Only PDF (.pdf) and PowerPoint (.pptx, .ppt) files are supported.",
        )

    content = await file.read()
    if len(content) > MAX_FILE_SIZE_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"'{file.filename}' exceeds the 25 MB maximum file size limit.",
        )
    await file.seek(0)

    pyq_id = str(uuid.uuid4())[:8]
    save_path = os.path.join(UPLOAD_DIR, f"pyq_{pyq_id}_{file.filename}")

    with open(save_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    try:
        pages = extract_document_pages(save_path)
    except Exception as exc:
        if os.path.exists(save_path):
            os.remove(save_path)
        raise HTTPException(status_code=400, detail=str(exc))

    if not pages:
        if os.path.exists(save_path):
            os.remove(save_path)
        raise HTTPException(status_code=400, detail=f"Could not extract readable text from '{file.filename}'.")

    full_text = get_full_text(pages)
    detected_year = _extract_year_hint(file.filename, full_text)

    REFERENCE_PYQS[pyq_id] = {
        "pyq_id": pyq_id,
        "filename": file.filename,
        "full_text": full_text,
        "detected_year": detected_year,
        "upload_order": len(REFERENCE_PYQS) + 1,
    }

    return {
        "pyq_id": pyq_id,
        "filename": file.filename,
        "detected_year": detected_year if detected_year > 0 else None,
    }


@app.delete("/pyq/{pyq_id}")
def delete_pyq(pyq_id: str):
    if pyq_id in REFERENCE_PYQS:
        del REFERENCE_PYQS[pyq_id]
    return {"status": "deleted", "pyq_id": pyq_id}


@app.post("/analyze/pyqs")
def scan_pyqs(req: PYQAnalyzeRequest):
    combined_pyq_text = _build_combined_pyq_text(req.pyq_ids)
    if not combined_pyq_text:
        raise HTTPException(status_code=400, detail="Attach at least one past paper (PYQ) first.")

    study_text = None
    if req.doc_ids:
        valid_docs = [DOCUMENTS[did] for did in req.doc_ids if did in DOCUMENTS]
        if valid_docs:
            study_text = _build_combined_study_text([d["doc_id"] for d in valid_docs], max_total_chars=18000)

    return analyze_pyq_patterns(pyq_text=combined_pyq_text, study_text=study_text)


@app.post("/analyze/pyqs/deep")
def deep_scan_pyqs(req: PYQAnalyzeRequest):
    """Requires at least 2 PYQs and produces a recency-weighted chart & trend breakdown."""
    valid_ids = [pid for pid in req.pyq_ids if pid in REFERENCE_PYQS]
    if len(valid_ids) < MIN_PYQS_FOR_DEEP_ANALYSIS:
        raise HTTPException(
            status_code=400,
            detail=f"Upload at least {MIN_PYQS_FOR_DEEP_ANALYSIS} past papers (PYQs) to unlock comparative trend & recency analysis.",
        )

    combined_pyq_text = _build_combined_pyq_text(valid_ids, max_total_chars=36000)
    study_text = None
    if req.doc_ids:
        valid_docs = [DOCUMENTS[did] for did in req.doc_ids if did in DOCUMENTS]
        if valid_docs:
            study_text = _build_combined_study_text([d["doc_id"] for d in valid_docs], max_total_chars=20000)

    return generate_deep_pyq_analysis(pyq_text=combined_pyq_text, study_text=study_text)


@app.post("/ask")
def ask_question(req: AskRequest):
    return ask_notes(req.question)


@app.post("/generate/exam")
def create_exam(req: ExamRequest):
    ids = _resolve_doc_ids(req.doc_ids, req.doc_id)
    combined_study_text = _build_combined_study_text(ids)
    combined_pyq_text = _build_combined_pyq_text(req.pyq_ids, req.pyq_id)

    result = generate_exam_paper(
        study_text=combined_study_text,
        exam_type=req.exam_type,
        pyq_text=combined_pyq_text,
    )

    num_pyqs = len(req.pyq_ids) if req.pyq_ids else (1 if req.pyq_id else 0)
    if num_pyqs > 0:
        result["blueprint_source"] = (
            f"Synthesized from {len(ids)} module{'s' if len(ids) > 1 else ''} · "
            f"Recency-Weighted {num_pyqs} PYQ{'s' if num_pyqs > 1 else ''}"
        )
    else:
        result["blueprint_source"] = f"Synthesized across {len(ids)} lecture module{'s' if len(ids) > 1 else ''}"

    return result


@app.post("/generate/flashcards")
def create_flashcards(req: FlashcardRequest):
    ids = _resolve_doc_ids(req.doc_ids, req.doc_id)
    combined_study_text = _build_combined_study_text(ids)
    combined_pyq_text = _build_combined_pyq_text(req.pyq_ids)

    return generate_flashcards(
        study_text=combined_study_text,
        num_cards=req.num_cards,
        pyq_text=combined_pyq_text,
    )


@app.post("/generate/mcqs")
def create_mcqs(req: MCQRequest):
    ids = _resolve_doc_ids(req.doc_ids, req.doc_id)
    combined_study_text = _build_combined_study_text(ids)
    combined_pyq_text = _build_combined_pyq_text(req.pyq_ids)

    enriched_text = combined_study_text
    if combined_pyq_text:
        enriched_text = f"{combined_study_text}\n\n{combined_pyq_text}"

    return generate_mcqs(study_text=enriched_text, num_questions=req.num_questions)


@app.post("/generate/cheatsheet")
def create_cheatsheet(req: CheatSheetRequest):
    ids = _resolve_doc_ids(req.doc_ids, req.doc_id)
    if not req.weak_topics:
        raise HTTPException(status_code=400, detail="Please provide at least one weak topic.")

    combined_study_text = _build_combined_study_text(ids)
    markdown = generate_cheat_sheet(study_text=combined_study_text, weak_topics=req.weak_topics)
    return {"cheatsheet": markdown}
