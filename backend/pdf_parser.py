import os
import re
import shutil
import subprocess
import fitz  # PyMuPDF
from pptx import Presentation

SOFFICE_CANDIDATES = [
    "soffice",
    "/Applications/LibreOffice.app/Contents/MacOS/soffice",
]


def _find_soffice() -> str | None:
    for candidate in SOFFICE_CANDIDATES:
        if candidate == "soffice":
            found = shutil.which("soffice")
            if found:
                return found
        elif os.path.exists(candidate):
            return candidate
    return None


def _convert_ppt_to_pptx(ppt_path: str) -> str:
    """Converts legacy .ppt to .pptx silently via LibreOffice, with macOS Keynote fallback."""
    abs_ppt = os.path.abspath(ppt_path)
    out_dir = os.path.dirname(abs_ppt)
    base, _ = os.path.splitext(abs_ppt)
    converted_pptx = f"{base}.pptx"

    soffice = _find_soffice()
    if soffice:
        subprocess.run(
            [soffice, "--headless", "--convert-to", "pptx", "--outdir", out_dir, abs_ppt],
            check=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=45,
        )
        if os.path.exists(converted_pptx):
            return converted_pptx

    # Fallback on macOS if Apple Keynote is installed
    if os.path.exists("/Applications/Keynote.app"):
        script = f'''
        tell application "Keynote"
            set theDoc to open POSIX file "{abs_ppt}"
            export theDoc to POSIX file "{converted_pptx}" as Microsoft PowerPoint
            close theDoc saving no
        end tell
        '''
        subprocess.run(["osascript", "-e", script], check=True, timeout=45)
        if os.path.exists(converted_pptx):
            return converted_pptx

    raise RuntimeError(
        "To parse legacy .ppt files, install LibreOffice (`brew install --cask libreoffice`) "
        "or save the presentation as .pptx / .pdf."
    )


def _clean_text(raw_text: str) -> str:
    lines = raw_text.splitlines()
    cleaned_lines = [
        line.strip()
        for line in lines
        if not re.match(r"^(page\s*)?\d+(\s*of\s*\d+)?$", line.strip(), re.IGNORECASE)
    ]
    clean_text = "\n".join(cleaned_lines)
    return re.sub(r"\n{3,}", "\n\n", clean_text).strip()


def extract_pdf_pages(pdf_path: str) -> list[dict]:
    """Reads a PDF and returns a clean list of pages with metadata."""
    doc = fitz.open(pdf_path)
    pages = []

    for page_num, page in enumerate(doc, start=1):
        clean_text = _clean_text(page.get_text("text"))
        if len(clean_text) > 30:
            pages.append({
                "page": page_num,
                "text": clean_text,
            })

    doc.close()
    return pages


def extract_pptx_slides(pptx_path: str) -> list[dict]:
    """Reads a .pptx presentation and extracts text, tables, and speaker notes per slide."""
    prs = Presentation(pptx_path)
    pages = []

    for slide_num, slide in enumerate(prs.slides, start=1):
        parts = []

        for shape in slide.shapes:
            if shape.has_text_frame:
                for para in shape.text_frame.paragraphs:
                    line = para.text.strip()
                    if line:
                        parts.append(line)

            if shape.has_table:
                for row in shape.table.rows:
                    row_text = " | ".join(
                        cell.text.strip() for cell in row.cells if cell.text.strip()
                    )
                    if row_text:
                        parts.append(row_text)

        if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
            notes = slide.notes_slide.notes_text_frame.text.strip()
            if notes:
                parts.append(f"[Speaker Notes]: {notes}")

        clean_text = _clean_text("\n".join(parts))
        if len(clean_text) > 15:
            pages.append({
                "page": slide_num,
                "text": clean_text,
            })

    return pages


def extract_document_pages(file_path: str) -> list[dict]:
    """Unified extractor supporting .pdf, .pptx, and legacy .ppt files."""
    lower = file_path.lower()
    if lower.endswith(".ppt"):
        pptx_path = _convert_ppt_to_pptx(file_path)
        return extract_pptx_slides(pptx_path)
    if lower.endswith(".pptx"):
        return extract_pptx_slides(file_path)
    return extract_pdf_pages(file_path)


def get_full_text(pages: list[dict]) -> str:
    """Combines all cleaned pages/slides into one string (used for Exam Generation)."""
    return "\n\n---\n\n".join(p["text"] for p in pages)
