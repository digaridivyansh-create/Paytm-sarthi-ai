# Paytm Saarthi AI

Paytm Saarthi AI is a bilingual (English & Hindi) financial and business ecosystem web application built for Small Merchants, Large Businesses, Consumers, and Students in India.

## Key Features

- **Four Persona Workspaces**:
  - **Small Merchant**: Daily khata & ledger tracking (UPI, Card, Wallet, Cash), inventory/top-SKU tracking, and business health overview.
  - **Large Business**: Multi-outlet comparison, net margin analytics, POS/branch tracking, and refund monitoring.
  - **Consumer**: Personal expense & savings goal tracking, Customer Insights with AI feedback, and financial planning.
  - **Student**: Allowance & hostel expense tracking, savings goals, Student Insights AI coach, and education loan guidance.
- **Saarthi Two-Way Voice & Chat AI Assistant**:
  - Supports English, Hindi (Devanagari), and Hinglish via text or microphone voice input/output.
  - Supports uploading **PDF, PPT/PPTX, and PNG** files for grounded explanation alongside verified workspace metrics, as well as general financial, tax, calculation, loan process, and required-document Q&A.
- **Fraud Awareness & Risk Indicator Scanner**:
  - Evaluates suspicious SMS, WhatsApp messages, payment links, and uploaded **PDF, PPT/PPTX, or PNG** screenshots/documents.
  - Highlights observable risk indicators and official reporting channels (1930 helpline, `cybercrime.gov.in`, Chakshu).
- **Loan Centre & Document Checklist**:
  - Indicative FOIR-based loan affordability assessment, KFS workflow stages, and AI document field extraction.
- **DPDP Consent & Audit Controls**:
  - Granular toggles for data, voice/document processing, and loan evaluation consent with activity logging.
- **Interactive Ecosystem & Architecture Explorer**:
  - Overview of platform architecture, trust guardrails, and interactive AI assistant preview.

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS, Lucide Icons, Motion
- **Backend**: Node.js, Express (`server.ts`)
- **AI Integration**: `@google/genai` (server-side API routes for assistant Q&A, speech transcription, TTS, insights, document extraction, and fraud scanning)
- **Persistence & Auth**: Firebase Firestore & Firebase Auth, plus demo workspace session storage
- **Document Parsing**: `jszip` for `.pptx` slide text extraction alongside native PDF/PNG multimodal inspection

## Environment Variables

Configure the required variables (see `.env.example`):

- `GEMINI_API_KEY`: API key for server-side Gemini calls.
- `APP_URL`: Application base URL at runtime.

## Local Development

```bash
npm install
npm run dev
```

The server runs on port `3000`.

## Scripts

- `npm run dev` — Start Express + Vite development server on port 3000
- `npm run build` — Build production frontend bundle (`vite build`)
- `npm run lint` — Type-check TypeScript (`tsc --noEmit`)
- `npm start` — Run server entry (`node server.ts`)
