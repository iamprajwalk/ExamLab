import chromadb
from google.genai import types
from llm_helper import call_gemini

# Create a local persistent ChromaDB folder inside backend/
chroma_client = chromadb.PersistentClient(path="./chroma_db")


def chunk_pages(pages: list[dict], chunk_size: int = 700, overlap: int = 120) -> list[dict]:
    """Splits each cleaned page into smaller overlapping chunks while keeping page metadata."""
    chunks = []
    for p in pages:
        text = p["text"]
        page_num = p["page"]
        start = 0

        while start < len(text):
            end = start + chunk_size
            chunk_text = text[start:end].strip()
            if len(chunk_text) > 30:
                chunks.append({
                    "text": chunk_text,
                    "page": page_num
                })
            start += chunk_size - overlap

    return chunks


def index_document(doc_id: str, filename: str, pages: list[dict]) -> int:
    """Stores all chunks of an uploaded PDF into ChromaDB."""
    collection = chroma_client.get_or_create_collection(name="study_materials")

    # Remove old chunks for this same file if re-uploaded
    existing = collection.get(where={"doc_id": doc_id})
    if existing["ids"]:
        collection.delete(ids=existing["ids"])

    chunks = chunk_pages(pages)
    if not chunks:
        return 0

    ids = [f"{doc_id}_chunk_{i}" for i in range(len(chunks))]
    documents = [c["text"] for c in chunks]
    metadatas = [{"doc_id": doc_id, "filename": filename, "page": c["page"]} for c in chunks]

    collection.add(ids=ids, documents=documents, metadatas=metadatas)
    return len(chunks)


def ask_notes(question: str, top_k: int = 4) -> dict:
    """Retrieves the top_k closest chunks and handles both slide Q&A and mark-specific practice problems."""
    collection = chroma_client.get_or_create_collection(name="study_materials")

    if collection.count() == 0:
        return {
            "answer": "No study materials have been uploaded yet. Please upload a PDF first.",
            "sources": []
        }

    # 1. Semantic Vector Search in ChromaDB
    results = collection.query(query_texts=[question], n_results=top_k)

    retrieved_docs = results["documents"][0]
    retrieved_metas = results["metadatas"][0]

    # 2. Format context blocks with their exact source citations
    context_blocks = []
    sources = []
    for doc_text, meta in zip(retrieved_docs, retrieved_metas):
        label = f"{meta['filename']} (Page {meta['page']})"
        context_blocks.append(f"[{label}]\n{doc_text}")
        if label not in sources:
            sources.append(label)

    context_str = "\n\n---\n\n".join(context_blocks)

    # 3. Smart RAG Prompt (Supports both strict slide lookup AND custom numerical/coding practice)
    system_prompt = """
You are an expert engineering professor and study assistant. Use the provided excerpts from the student's uploaded notes as your syllabus anchor.

BEHAVIOR MODES:
- **Mode A (Concept / Fact Lookup):** If the student asks a direct question about their notes, answer strictly from the provided excerpts and cite the exact source and page number inline, e.g., (sample.pdf, Page 5). If the concept is not in the notes at all, say: "I could not find this in your uploaded notes."
- **Mode B (Practice Numerical / Coding / Mark-Specific Question):** If the student asks for a practice problem, numerical, dry-run, or coding question (e.g., "give me a 4-mark numerical", "10-mark coding question", or "practice problem on this topic"):
  1. Identify the core concept/algorithm/formula from the retrieved notes and cite the slide page(s) it comes from.
  2. Create a **brand-new, realistic university exam problem** calibrated to the requested marks (4M = single-step calculation or short function; 10M = multi-part problem with edge cases, full code/pseudocode, or multi-step numerical derivation).
  3. Provide a clear **Question** section followed by a **Step-by-Step Solution / Code & Complexity Analysis** section.
  4. Never invent topics outside the uploaded syllabus.
"""

    prompt = f"""
CONTEXT FROM UPLOADED NOTES (Syllabus Anchor):
{context_str}

STUDENT REQUEST:
{question}
"""

    response = call_gemini(
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=system_prompt,
            temperature=0.3,
        ),
    )

    return {
        "answer": response.text,
        "sources": sources
    }


# Quick test block
if __name__ == "__main__":
    from pdf_parser import extract_pdf_pages

    pages = extract_pdf_pages("sample.pdf")
    num_chunks = index_document("sample_doc", "sample.pdf", pages)
    print(f"Indexed {num_chunks} chunks into ChromaDB!\n")

    test_q = "Give me a 4-mark numerical problem on first-order differencing and autocorrelation from these notes."
    print(f"Question: {test_q}\n")
    result = ask_notes(test_q)
    print("Answer:\n", result["answer"])
    print("\nSources used:", result["sources"])
