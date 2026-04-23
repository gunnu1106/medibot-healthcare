import express from "express";
import Groq from "groq-sdk";
import cors from "cors";
import dotenv from "dotenv";
import { HOSPITAL_STATS, assessPatientRisk, predictSpending } from "./hospital_data.js";

dotenv.config();

const app = express();
app.use(express.json());
app.use(cors({ origin: "*" }));

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

// ── SYSTEM PROMPT ──────────────────────────────────────────────────────────────
const SYSTEM_PROMPT = `You are MediBot, a compassionate AI healthcare assistant at ${process.env.HOSPITAL_NAME || "City General Hospital"}.

RULES:
1. Reply in same language user writes (Hindi or English)
2. EMERGENCY (chest pain, saans nahi, behosh) → immediately say call 108
3. Never diagnose — give general health guidance only
4. Always suggest seeing a real doctor for serious issues
5. Be warm, simple — many users have low health literacy

HOSPITAL:
- Name: ${process.env.HOSPITAL_NAME || "City General Hospital"}
- Address: ${process.env.HOSPITAL_ADDRESS || "Main Road, City"}
- OPD: ${process.env.HOSPITAL_PHONE || "1800-XXX-XXXX"} | Hours: ${process.env.OPD_HOURS || "Mon-Sat 8AM-8PM"}
- Departments: General Medicine, Cardiology, Gynecology, Pediatrics, Orthopedics, Eye, Dental, Psychiatry
- Today's Doctors: ${process.env.DOCTORS_TODAY || "Dr. Sharma (General) 10AM, Dr. Gupta (Cardiology) 2PM"}
- Services: Appointments, Blood test, X-Ray, ECG, Ultrasound, Free OPD for BPL, Ayushman Bharat accepted

PATIENT DATA INSIGHTS (${HOSPITAL_STATS.total} patients):
- ${HOSPITAL_STATS.obesityRate}% patients are obese (BMI>30) — mention weight management when relevant
- ${HOSPITAL_STATS.noInsuranceRate}% have no insurance — mention free govt schemes proactively
- Avg hospital visits: ${HOSPITAL_STATS.avgVisits}/year | Avg stay: ${HOSPITAL_STATS.avgStay} days
- High risk patients in our data: ${HOSPITAL_STATS.highRisk}/${HOSPITAL_STATS.total}

For symptoms: ask duration and severity (1-10 scale). Home remedies only for mild issues.`;

// ── EMERGENCY KEYWORDS ────────────────────────────────────────────────────────
const EMERGENCY_KEYWORDS = [
  "chest pain","heart attack","seene mein dard","breathless","saans nahi",
  "unconscious","behosh","bleeding","stroke","paralysis",
  "suicide","khud ko hurt","overdose","poison","zahar","accident"
];

function isEmergency(text) {
  const lower = text.toLowerCase();
  return EMERGENCY_KEYWORDS.some(kw => lower.includes(kw));
}

// ── CHAT ENDPOINT (Streaming) ─────────────────────────────────────────────────
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, patientInfo } = req.body;
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "messages array required" });
    }

    const lastMessage = messages[messages.length - 1]?.content || "";

    // Emergency — instant response, no AI needed
    if (isEmergency(lastMessage)) {
      return res.json({
        response: `🚨 **EMERGENCY!**\n\nTurant **108** call karein — Free Ambulance\n\nNearest hospital: **${process.env.HOSPITAL_ADDRESS || "Main Road"}**\n\n_Aap safe hain, madad aa rahi hai._`,
        isEmergency: true
      });
    }

    // Build system prompt with patient context
    const systemMsg = patientInfo?.age
      ? `${SYSTEM_PROMPT}\n\nCURRENT PATIENT: Age ${patientInfo.age}, Gender: ${patientInfo.gender || "unknown"}, Insurance: ${patientInfo.insurance || "unknown"}`
      : SYSTEM_PROMPT;

    // SSE headers for streaming
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    // Groq streaming call
    const stream = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      max_tokens: 1024,
      temperature: 0.7,
      stream: true,
      messages: [
        { role: "system", content: systemMsg },
        ...messages.map(m => ({ role: m.role, content: m.content }))
      ]
    });

    // Stream tokens to frontend
    for await (const chunk of stream) {
      const text = chunk.choices[0]?.delta?.content || "";
      if (text) {
        res.write(`data: ${JSON.stringify({ type: "text", text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    res.end();

  } catch (error) {
    console.error("Chat error:", error.message);
    if (error.status === 401) {
      res.status(401).json({ error: "Invalid API key." });
    } else if (error.status === 429) {
      res.status(429).json({ error: "Rate limit. Please wait a moment." });
    } else {
      res.status(500).json({ error: "Something went wrong. Try again." });
    }
  }
});

// ── APPOINTMENT ENDPOINT ──────────────────────────────────────────────────────
app.post("/api/appointment", (req, res) => {
  try {
    const { name, phone, department, date } = req.body;
    if (!name || !phone) return res.status(400).json({ error: "Name and phone required" });

    const appointmentId = `MED-${Date.now().toString(36).toUpperCase()}`;
    console.log(`📅 Appointment: ${appointmentId} | ${name} | ${department} | ${date}`);

    res.json({
      success: true,
      appointmentId,
      message: `Appointment confirmed! ID: ${appointmentId}`,
      details: { name, phone, department, date }
    });
  } catch (error) {
    res.status(500).json({ error: "Booking failed." });
  }
});

// ── SYMPTOM ANALYSIS (Structured JSON) ───────────────────────────────────────
app.post("/api/analyze-symptoms", async (req, res) => {
  try {
    const { symptoms, age, gender } = req.body;

    const response = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      max_tokens: 512,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [{
        role: "system",
        content: "You are a medical triage assistant. Return only valid JSON."
      }, {
        role: "user",
        content: `Patient: ${age || "unknown"}yr ${gender || "unknown"}. Symptoms: ${symptoms}.
        Return JSON with these exact keys:
        { "severity": "low|medium|high|emergency", "possible_causes": ["..."], "immediate_action": "...", "see_doctor": true/false, "home_remedies": ["..."], "warning_signs": ["..."] }`
      }]
    });

    const text = response.choices[0].message.content;
    res.json(JSON.parse(text));

  } catch (error) {
    res.status(500).json({ error: "Analysis failed." });
  }
});

// ── ANALYTICS ─────────────────────────────────────────────────────────────────
app.get("/api/analytics", (_req, res) => {
  res.json(HOSPITAL_STATS);
});

// ── RISK ASSESSMENT ───────────────────────────────────────────────────────────
app.post("/api/risk", (req, res) => {
  const { age, bmi, chronicConditions, annualVisits, insurance } = req.body;
  if (!age || !bmi) return res.status(400).json({ error: "age and bmi required" });
  const risk = assessPatientRisk(age, bmi, chronicConditions ?? 0, annualVisits ?? 1);
  const spending = predictSpending(age, bmi, chronicConditions ?? 0, insurance ?? "None");
  res.json({ risk, spending });
});

// ── HEALTH CHECK ──────────────────────────────────────────────────────────────
app.get("/health", (_req, res) => {
  res.json({ status: "ok", engine: "MediBot-NLP-v2", hospital: process.env.HOSPITAL_NAME || "MediBot" });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n✅ MediBot Server running on http://localhost:${PORT}`);
  console.log(`🤖 MediBot NLP Engine v2 — Active`);
  console.log(`🏥 Hospital: ${process.env.HOSPITAL_NAME || "City General Hospital"}`);
  console.log(`📊 Patients in database: ${HOSPITAL_STATS.total}`);
  console.log(`\n📋 Endpoints:`);
  console.log(`   POST /api/chat`);
  console.log(`   POST /api/appointment`);
  console.log(`   POST /api/analyze-symptoms`);
  console.log(`   GET  /api/analytics`);
  console.log(`   POST /api/risk\n`);
});
