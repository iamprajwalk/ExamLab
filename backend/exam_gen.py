from typing import Optional
from google.genai import types
from pydantic import BaseModel
from llm_helper import call_gemini


# --- 1. Structured Schemas ---
class SubQuestion(BaseModel):
    label: str            # e.g., "1A", "1B", "1C"
    marks: int            # e.g., 2, 3, or 5 (summing to 10 per main question)
    bloom_level: str      # e.g., "L2 (Understand)", "L3 (Apply)", "L4 (Analyze)"
    topic: str            # Concept tested from the study material
    question: str         # Realistic scenario/numerical/application question
    answer_key: str       # Step-by-step model solution


class MainQuestionBlock(BaseModel):
    question_number: int  # 1, 2, 3 (Mid-Sem) or 1..5 (End-Sem)
    total_marks: int      # Always 10 marks per main question
    sub_questions: list[SubQuestion]


class ExamPaper(BaseModel):
    exam_title: str       # e.g., "Mid-Semester Examination" or "End-Semester Examination"
    total_marks: int      # 30 for Mid-Sem, 50 for End-Sem
    duration: str         # "1.5 Hours" for Mid-Sem, "3 Hours" for End-Sem
    blueprint_source: str # "Matched uploaded PYQ pattern" or "Standard University Blueprint"
    blocks: list[MainQuestionBlock]


class MCQ(BaseModel):
    question: str
    options: list[str]
    correct_index: int    # 0, 1, 2, or 3
    topic: str
    explanation: str


class MCQSet(BaseModel):
    mcqs: list[MCQ]


class Flashcard(BaseModel):
    front: str            # Crisp conceptual prompt, formula challenge, or edge case
    back: str             # Concise, high-yield answer + key formula/takeaway
    topic: str            # Module / concept tag
    high_yield: bool      # True if frequently tested in PYQs or core exam concept


class FlashcardDeck(BaseModel):
    cards: list[Flashcard]


class PYQPattern(BaseModel):
    topic: str            # Recurring topic or question archetype
    frequency: str        # e.g., "Seen in 3/4 papers"
    question_type: str    # e.g., "Numerical Tracing", "Code Design", "Theory"
    priority: str         # "High" or "Medium"


class PYQRadarReport(BaseModel):
    patterns: list[PYQPattern]


# Deep Recency-Weighted PYQ Analysis Schemas
class TopicWeightItem(BaseModel):
    topic: str
    weighted_percentage: int   # 0 to 100 (recency-weighted share across papers)
    appearances: str           # e.g., "3 of 3 papers (2023–2025)"
    recency_trend: str         # "Rising", "Consistent", or "Declining"
    avg_marks: int             # Typical marks per exam (e.g., 6, 8, 10)
    priority: str              # "High", "Medium", or "Low"


class QuestionArchetypeStat(BaseModel):
    category: str              # e.g., "Numerical & Calculation", "Code / Hardware Tracing", "Design & Application", "Conceptual / Theory"
    percentage: int            # Sums to ~100 across categories
    description: str           # Brief note on how it appears in recent papers


class PredictedExamFocus(BaseModel):
    topic: str
    question_style: str
    rationale: str             # Why this is predicted based on recency + recurrence


class DeepPYQAnalysis(BaseModel):
    executive_summary: str
    recency_weighting_note: str
    papers_analyzed: list[str]
    topic_weights: list[TopicWeightItem]
    question_types: list[QuestionArchetypeStat]
    predicted_hotspots: list[PredictedExamFocus]


# --- 2. System Prompt ---
EXAM_SYSTEM_PROMPT = """
You are a senior engineering university professor setting an official closed-book semester exam.
STRICT RULES:
1. NEVER write "according to the slides", "based on the notes", "in the text", or mention any page/slide numbers.
2. AVOID shallow "Define X" or "List Y" questions. Every 3M, 5M, or 6M question must give a concrete scenario, dataset, code snippet, system constraint, or numerical problem requiring the student to apply, trace, derive, or analyze concepts.
3. Organize the exam into 10-mark main question blocks (Q1, Q2, Q3 for Mid-Sem = 30 Marks; Q1 to Q5 for End-Sem = 50 Marks), where each main question splits into sub-questions like (2M + 3M + 5M) or (4M + 6M).
4. Every single concept tested MUST come strictly from the provided STUDY MATERIAL. If Reference PYQs are provided, detect recurring question archetypes across them—giving HIGHER weight to more recent papers—and generate fresh variants grounded strictly in the study material.
"""


def generate_exam_paper(
    study_text: str,
    exam_type: str = "Mid-Sem",
    pyq_text: Optional[str] = None,
) -> dict:
    if exam_type == "End-Sem":
        structure = "5 Main Questions (Q1 to Q5), 10 marks each = 50 Marks total, Duration: 3 Hours."
    else:
        structure = "3 Main Questions (Q1 to Q3), 10 marks each = 30 Marks total, Duration: 1.5 Hours."

    pyq_section = ""
    if pyq_text and len(pyq_text.strip()) > 50:
        pyq_section = f"""
REFERENCE PAST QUESTION PAPERS (Prioritize recurring patterns, giving highest weight to the most recent papers):
{pyq_text[:30000]}
"""

    prompt = f"""
Create a {exam_type} Examination paper following this structure:
{structure}
{pyq_section}
STUDY MATERIAL (Source of all syllabus topics, formulas, and answers):
{study_text[:100000]}
"""

    response = call_gemini(
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=EXAM_SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=ExamPaper,
            temperature=0.4,
        ),
    )
    return ExamPaper.model_validate_json(response.text).model_dump()


def generate_mcqs(study_text: str, num_questions: int = 5) -> dict:
    prompt = f"""
Create {num_questions} conceptual and scenario-based multiple-choice questions (4 options each) covering distinct topics across the study material. Avoid trivial recall questions.

STUDY MATERIAL:
{study_text[:100000]}
"""
    response = call_gemini(
        contents=prompt,
        config=types.GenerateContentConfig(
            system_instruction=EXAM_SYSTEM_PROMPT,
            response_mime_type="application/json",
            response_schema=MCQSet,
            temperature=0.4,
        ),
    )
    return MCQSet.model_validate_json(response.text).model_dump()


def generate_flashcards(
    study_text: str,
    num_cards: int = 12,
    pyq_text: Optional[str] = None,
) -> dict:
    pyq_hint = ""
    if pyq_text and len(pyq_text.strip()) > 50:
        pyq_hint = f"""
PAST PAPERS (Flag cards covering repeated/recent PYQ concepts with high_yield=true and prioritize them):
{pyq_text[:20000]}
"""

    prompt = f"""
Create {num_cards} crisp, high-yield active-recall flashcards covering all major topics in the STUDY MATERIAL.
Rules for flashcards:
- Front: Ask a focused conceptual question, edge-case check, formula derivation prompt, or mini code-output challenge (keep under 35 words).
- Back: Give a crystal-clear, memorable answer with the exact formula, rule, or step-by-step reasoning (keep under 70 words).
- Cover all modules evenly. Mark core exam concepts or repeated PYQ patterns with high_yield=true.
{pyq_hint}
STUDY MATERIAL:
{study_text[:100000]}
"""
    response = call_gemini(
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=FlashcardDeck,
            temperature=0.35,
        ),
    )
    return FlashcardDeck.model_validate_json(response.text).model_dump()


def analyze_pyq_patterns(pyq_text: str, study_text: Optional[str] = None) -> dict:
    syllabus_context = f"\nSYLLABUS CONTEXT:\n{study_text[:30000]}" if study_text else ""
    prompt = f"""
Analyze the uploaded Past Year Question Papers (PYQs) below and extract the top 5 most frequently repeated question types, recurring topics, and high-weightage problem archetypes. Give higher weight to newer/more recent papers.

PAST PAPERS:
{pyq_text[:40000]}
{syllabus_context}
"""
    response = call_gemini(
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=PYQRadarReport,
            temperature=0.25,
        ),
    )
    return PYQRadarReport.model_validate_json(response.text).model_dump()


def generate_deep_pyq_analysis(pyq_text: str, study_text: Optional[str] = None) -> dict:
    """Generates a comprehensive recency-weighted multi-paper trend & chart breakdown."""
    syllabus_context = (
        f"\nUPLOADED SYLLABUS MODULES (Map PYQ topics to these modules where relevant):\n{study_text[:25000]}"
        if study_text
        else ""
    )
    prompt = f"""
Perform a rigorous, quantitative exam trend analysis across all provided Past Year Question Papers (PYQs).
CRITICAL RECENCY WEIGHTING RULE:
- Identify the chronological order of the papers from their filenames and headers (e.g., 2025/2026 papers are the newest; 2022/2023 papers are older).
- Assign HIGHER WEIGHT (e.g., 1.5x–2.0x) to topics and question formats appearing in the MOST RECENT papers compared to older papers.
- Explicitly explain in `recency_weighting_note` which papers were weighted highest based on detected dates/recency.
- Provide 6 to 8 ranked `topic_weights` whose `weighted_percentage` values sum to ~100%.
- Provide 3 to 4 `question_types` (e.g., Numerical / Calculation, Code / Circuit Tracing, Design & Application, Conceptual / Theory) whose `percentage` values sum to 100%.
- Provide 4 `predicted_hotspots` representing the highest-probability exam questions for the upcoming exam.

PAST PAPERS (Ordered with recency metadata):
{pyq_text[:55000]}
{syllabus_context}
"""
    response = call_gemini(
        contents=prompt,
        config=types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=DeepPYQAnalysis,
            temperature=0.25,
        ),
    )
    return DeepPYQAnalysis.model_validate_json(response.text).model_dump()


def generate_cheat_sheet(study_text: str, weak_topics: list[str]) -> str:
    topics_str = ", ".join(weak_topics)
    prompt = f"""
The student got questions wrong on these specific topics: {topics_str}.
Using ONLY the provided study material, build a crisp Markdown revision sheet targeting these weak topics with key formulas, worked intuition, and common exam traps.

STUDY MATERIAL:
{study_text[:100000]}
"""
    response = call_gemini(
        contents=prompt,
        config=types.GenerateContentConfig(temperature=0.3),
    )
    return response.text
