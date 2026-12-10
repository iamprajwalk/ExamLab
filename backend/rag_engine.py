import hashlib
import math
import re
import chromadb
from chromadb.api.types import Documents, EmbeddingFunction, Embeddings
from google.genai import types
from llm_helper import call_gemini


class LightweightHashEmbedding(EmbeddingFunction[Documents]):
    """Zero-dependency, low-RAM (<1MB) deterministic TF-IDF/n-gram embedding function for ChromaDB."""

    def __init__(self, dim: int = 384):
        self.dim = dim

    def _embed_text(self, text: str) -> list[float]:
        vec = [0.0] * self.dim
        tokens = re.findall(r"[a-z0-9]{2,}", text.lower())
        if not tokens:
            vec[0] = 1.0
            return vec

        # Unigrams + bigrams for strong technical/syllabus phrase matching
        terms = tokens + [f"{tokens[i]}_{tokens[i+1]}" for i in range(len(tokens) - 1)]
        counts: dict[str, int] = {}
        for t in terms:
            counts[t] = counts.get(t, 0) + 1

        for term, tf in counts.items():
            digest = hashlib.blake2b(term.encode("utf-8"), digest_size=8).digest()
            h = int.from_bytes(digest, "little")
            idx = h % self.dim
            sign = 1.0 if ((h >> 16) & 1) == 0 else -1.0
            vec[idx] += sign * (1.0 + math.log(tf))

        norm = math.sqrt(sum(x * x for x in vec)) or 1.0
        return [x / norm for x in vec]

    def __call__(self, input: Documents) -> Embeddings:
        return [self._embed_text(doc) for doc in input]


# Create a local persistent ChromaDB folder inside backend/
chroma_client = chromadb.PersistentClient(path="./chroma_db")
embedding_fn = LightweightHashEmbedding(dim=384)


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
    """Stores all chunks of an uploaded PDF/PPTX into ChromaDB."""
    collection = chroma_client.get_or_create_collection(
        name="study_materials",
        embedding_function=embedding_fn,
    )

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

    # Batch add in chunks of 100 to keep peak memory tiny on 512MB instances
    batch_size = 100
    for i in range(0, len(ids), batch_size):
        collection.add(
            ids=ids[i : i + batch_size],
            documents=documents[i : i + batch_size],
            metadatas=metadatas[i : i + batch_size],
        )
    return len(chunks)


def ask_notes(question: str, top_k: int = 4) -> dict:
    """Retrieves the top_k closest chunks and handles both slide Q&A and mark-specific practice problems."""
    collection = chroma_client.get_or_create_collection(
        name="study_materials",
        embedding_function=embedding_fn,
    )

    if collection.count() == 0:
        return {
            "answer": "No study materials have been uploaded yet. Please upload a PDF first.",
            "sources": []
        }

    # 1. Vector Search in ChromaDB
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
