# ExamLab

Live demo: https://exam-lab-nine.vercel.app

A syllabus-grounded study and exam prep web app built with FastAPI, React, ChromaDB, and the Google GenAI SDK. Upload lecture slides, notes, and past question papers to generate mock exams, analyze recurring topics, and ask doubts with page-level citations.

## What it does
- Upload multiple PDF or PPTX lecture files at once
- Generate Mid-Sem and End-Sem mock papers based on your uploaded notes
- Analyze past-year question papers (PYQs) to spot repeated topics
- Create MCQs, flashcards, and quick revision sheets for weak topics
- Chat with your notes and get answers with exact slide/page references

## Stack
- Frontend: React, Vite (Vercel)
- Backend: FastAPI, PyMuPDF, ChromaDB, Gemini API (Render)

## Running locally

Backend:
    cd backend
    python3 -m venv venv
    source venv/bin/activate
    pip install -r requirements.txt
    export GEMINI_API_KEY="your_api_key"
    uvicorn main:app --reload

Frontend:
    cd frontend
    npm install
    npm run dev
