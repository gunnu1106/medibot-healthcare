# MediBot — AI Healthcare Chatbot

> **© 2024 Gunjan Rani. All Rights Reserved. Unauthorized use or copying is strictly prohibited.**

**[🔴 Live Preview → Click Here](https://gunnu1106.github.io/medibot-healthcare/healthcare-chatbot.html)**

An AI-powered healthcare chatbot for hospitals that supports Hindi + English, emergency detection, appointment booking, and symptom analysis — built with Node.js, Express, and Groq (LLaMA 3.3 70B).

---

## Features

- **Bilingual AI Chat** — Responds in Hindi or English automatically
- **Emergency Detection** — Instantly detects critical keywords (chest pain, stroke, etc.) and alerts with 108 ambulance info
- **Symptom Analysis** — Structured AI triage with severity rating
- **Appointment Booking** — Book OPD appointments via API
- **Patient Risk Assessment** — BMI + age-based health risk scoring
- **Hospital Analytics** — Real-time patient stats dashboard
- **Streaming Responses** — SSE-based token streaming for smooth UX

## Tech Stack

| Layer | Tech |
|-------|------|
| Backend | Node.js, Express.js |
| AI Engine | Groq API (LLaMA 3.3 70B) |
| Frontend | Vanilla HTML/CSS/JS |
| Protocol | REST API + Server-Sent Events |

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/chat` | Streaming chat (SSE) |
| POST | `/api/appointment` | Book appointment |
| POST | `/api/analyze-symptoms` | AI symptom triage |
| POST | `/api/risk` | Patient risk assessment |
| GET | `/api/analytics` | Hospital stats |
| GET | `/health` | Server health check |

## Setup

```bash
# Install dependencies
npm install

# Configure environment
cp .env.example .env
# Edit .env with your GROQ_API_KEY and hospital details

# Run server
npm start
```

Open `healthcare-chatbot.html` in browser — make sure backend is running on port 3001.

## Project Structure

```
medibot-healthcare/
├── healthcare-chatbot.html   # Frontend UI
├── server.js                 # Express backend + Groq integration
├── hospital_data.js          # Hospital dataset + risk models
├── package.json
├── .env.example
└── README.md
```

## Author

**Gunjan Rani** — MCA Student, AI/ML Developer  
[LinkedIn](https://linkedin.com/in/gunjan-singh-014906245) | gunnugunjan582@gmail.com

---

*© 2024 Gunjan Rani. All Rights Reserved.*
