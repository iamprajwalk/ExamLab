import os
import time
from dotenv import load_dotenv
from google import genai
from google.genai import errors, types

load_dotenv()
client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
]


def call_gemini(contents: str, config: types.GenerateContentConfig):
    """Tries supported Gemini models with automatic fallback and retry on busy/unavailable errors."""
    last_error = None

    for attempt in range(3):
        for model_name in MODELS:
            try:
                return client.models.generate_content(
                    model=model_name,
                    contents=contents,
                    config=config,
                )
            except errors.APIError as e:
                last_error = e
                # 503 = Busy, 429 = Rate limit, 404 = Model deprecated/unavailable
                if e.code in (503, 429, 404):
                    print(f"[Warning] {model_name} unavailable ({e.code}), trying next...")
                    time.sleep(1.5)
                    continue
                raise e

    raise RuntimeError(f"Gemini servers are currently busy. Last error: {last_error}")
