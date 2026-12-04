import os
import time
from fastapi import FastAPI, HTTPException, UploadFile, File, Form, Request # Added Form and File
from pydantic import BaseModel
from google import genai
from google.genai import types
from openai import OpenAI
from dotenv import load_dotenv
from fastapi.middleware.cors import CORSMiddleware
import asyncio
from typing import Optional
import fitz  # PyMuPDF
from docx import Document
import io

load_dotenv()
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_headers=["*"],
    allow_methods=["*"],
)

# class ChatRequest(BaseModel):
#     prompt: str = Form(...), 
#     file: Optional[UploadFile] = File(None)

# --- SYSTEM PROMPT ---
# This ensures that if the user asks for code, the AI doesn't talk too much.
CODING_SYSTEM_PROMPT = (
    "You are a highly efficient coding assistant. "
    "If the user's question is about programming or asks for code, "
    "provide ONLY the code block and how to implement it or run it and what libraries to install or what are the other requirements to implement it. Do not provide explanations, "
    "introductory text, or concluding remarks unless the code itself is non-functional without them."
    "if the user's question is not about coding, answer normally."
)

# IMPORTANT: Key 2 should ideally be from a COMPLETELY different Google Account
client_openai = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
client_gemini_main = genai.Client(api_key=os.getenv("GEMINI_API_KEY_1"))
client_gemini_judge = genai.Client(api_key=os.getenv("GEMINI_API_KEY_2"))

# 1. Define the Google Search Tool
search_tool = types.Tool(google_search=types.GoogleSearch())

@app.post("/chat")
async def process_chat(
    prompt: str = Form(...),            # Accept prompt as Form data
    file: Optional[UploadFile] = File(None) # Accept file as File data
):
    try:
        file_content = ""
        if file:
            content_bytes = await file.read()
            filename = file.filename.lower()

            try:
                if filename.endswith('.pdf'):
                    # Extract text from PDF
                    with fitz.open(stream=content_bytes, filetype="pdf") as doc:
                        file_content = "\n".join([page.get_text() for page in doc])
                
                elif filename.endswith('.docx'):
                    # Extract text from Word
                    doc = Document(io.BytesIO(content_bytes))
                    file_content = "\n".join([para.text for para in doc.paragraphs])
                
                else:
                    # Fallback for .txt, .csv, etc.
                    file_content = content_bytes.decode('utf-8', errors='replace')
                    
                file_content = f"\n\n[Attached File Content: {file.filename}]\n{file_content}"
            except Exception as e:
                file_content = f"\n\n[Error reading file {file.filename}: {str(e)}]"
                
        full_user_query = f"{prompt}{file_content}"

        # 1. Get ChatGPT Answer
        gpt_res = client_openai.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": CODING_SYSTEM_PROMPT},
                {"role": "user", "content": full_user_query}
            ]
        )
        gpt_text = gpt_res.choices[0].message.content

        # 2. Get Gemini Answer (Key 1)
        gem_res = client_gemini_main.models.generate_content(
            model='gemini-2.5-flash', 
            contents=full_user_query,
            config=types.GenerateContentConfig(
                system_instruction=CODING_SYSTEM_PROMPT, # <--- ADDED SYSTEM PROMPT
                tools=[search_tool]
            )
        )
        gemini_text = gem_res.text

        # 3. THE SAFE DELAY
        # Free Tier usually allows 15 RPM. 
        # Waiting 6 seconds between Gemini calls makes it impossible to hit 429.
        await asyncio.sleep(6.0) 

        # 4. Get Judge Verdict (Key 2)
        current_date = time.strftime("%B %d, %Y")
        eval_prompt = f"""
        You are an expert impartial and un-bias judge evaluating two AI responses.
        Current Date: {current_date}

        Evaluation Criteria:
        1. Accuracy: Which model provides facts consistent with the current date?
        2. Recency: If the user asked about a current event, did the model use 2026 data or get stuck in 2023?
        3. Formatting: Which answer is easier to read?

        User Query: {full_user_query}
        
        Response Gemini: {gemini_text}
        Response ChatGPT: {gpt_text}

        Task: 
        1. If it's a tie and NOT a coding question, say 'Tie'.
        2. If it's a factual question, pick the most up-to-date model (2026 data) and give name of model which have more accuracy.
        3. If it's a coding question, review both for errors. Pick the one with fewer errors, 
           fix those errors, and provide the FULL updated code. State which model provided the base.
        """
        verdict_res = client_gemini_judge.models.generate_content(
            model='gemini-2.5-flash', 
            contents=eval_prompt
        )
        verdict = verdict_res.text

        return {
            "client_gemini_main": gemini_text,
            "client_chatgpt": gpt_text,
            "client_gemini_judge": verdict,
            "quotas": {"status": "Sequential Mode (15s Delay)"}
        }
    
    except Exception as e:
        if "429" in str(e):
            return {
                "client_gemini_main": "Rate limit hit. Try again after 24 hours.",
                "client_chatgpt": gpt_text if 'gpt_text' in locals() else "Error!! Rate limit hit. Try again after 24 hours.",
                "client_gemini_judge": "The Judge is waiting for the rate limit to reset.",
                "quotas": {"status": "Throttled"}
            }
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
