live link=https://paytm-saarthi-ai.ai.studio/
# Paytm Saarthi AI

**An Everyday Bilingual (Hindi & English) Financial, Business & AI Ecosystem for India**

![Paytm Saarthi AI Ecosystem](src/assets/images/hero_paytm_ecosystem_1797236886024.jpg)

Paytm Saarthi AI is a full-stack web application built to serve **Small Merchants**, **Large Businesses**, **Consumers**, and **Students** inside one unified, privacy-conscious financial workspace. It combines live ledger and goal tracking across **UPI, Card, Wallet, and Cash**, two-way **Hindi / English / Hinglish** voice interaction, **PDF / PPT / PNG** multimodal analysis, AI-powered fraud risk scanning, and transparent loan readiness tools.

---

## Table of Contents

- [Persona Workspaces & Feature Showcase](#persona-workspaces--feature-showcase)
- [Core Platform Capabilities](#core-platform-capabilities)
- [Architecture Overview](#architecture-overview)
- [API Endpoints](#api-endpoints)
- [Project Structure](#project-structure)
- [Tech Stack](#tech-stack)
- [Setup & Running Locally](#setup--running-locally)

---

## Persona Workspaces & Feature Showcase

### 1. Small Merchant (Kirana & Micro-Retail)

Designed for local shopkeepers and micro-merchants managing daily cashflow and inventory.

![Small Merchant Kirana Store Workspace](src/assets/images/feature_merchant_kirana_1797236885332.jpg)

- **Daily Khata & Ledger**: Record sales and expenses across **UPI, Card, Wallet, and Cash** payment modes.
- **Inventory & Top-SKU Tracking**: Track unit prices, stock levels, and fast/slow-moving products.
- **Voice-First Saarthi AI**: Ask questions in Hindi, English, or Hinglish about daily sales, margins, GST concepts, or uploaded bills/reports (PDF, PPT, PNG).

---

### 2. Large Business (Multi-Outlet Enterprise Intelligence)

Built for multi-branch retail chains and SMEs needing outlet-level comparisons and operational controls.

![Large Business Multi-Outlet Analytics](src/assets/images/feature_business_bi_1797236886540.jpg)

- **Outlet Performance & Net Margin Analytics**: Compare revenue, expenses, and net profit across branches.
- **POS & Settlement Insights**: Monitor payment channel split across UPI, Card, Wallet, and Cash.
- **Presentation & Report Q&A**: Upload quarterly **PPT/PPTX decks**, **PDF statements**, or **PNG dashboards** for instant executive summaries.

---

### 3. Consumer (Personal Finance, Customer Insights & Fraud Shield)

Helps individuals and families track household budgets, build emergency buffers, and stay protected from payment scams.

![Consumer Family Budgeting & Digital Payment Safety](src/assets/images/feature_consumer_family_1797236888088.jpg)

- **Household Ledger & Savings Goals**: Track expenses across UPI, Card, Wallet, and Cash alongside emergency fund or purchase goals.
- **Customer Insights + AI Coach**: Interactive expense & savings breakdown with personalized AI explanation and spoken feedback in Hindi or English.
- **Fraud Risk Shield**: Paste suspicious SMS/WhatsApp/URL text or upload **PDF, PPT/PPTX, or PNG** screenshots to inspect risk indicators and get official reporting steps (`1930`, `cybercrime.gov.in`, Chakshu).

---

### 4. Student (Campus Budgeting, Student Insights & Education Loan Guidance)

Tailored for college students managing monthly allowances, hostel expenses, savings targets, and education financing.

![Student Campus Financial Planning](src/assets/images/feature_student_campus_1797236887763.jpg)

- **Allowance & Hostel Expense Tracker**: Monitor monthly caps, pocket money, and savings progress.
- **Student Insights AI Coach**: Visual analytics paired with an AI coach that explains spending patterns and gives actionable weekly feedback aloud in Hindi or English.
- **Education Loan Guidance**: Ask Saarthi AI about moratorium periods, step-by-step bank/Vidya Lakshmi processes, and complete required document checklists.

---

### 5. Loan Centre (FOIR Affordability, KFS & Document Verification)

Promotes transparent credit readiness without pressure or hidden fees.

![Loan Centre Affordability & Document Verification](src/assets/images/feature_loan_centre_1797236888081.jpg)

- **Indicative FOIR Affordability Calculator**: Evaluates monthly income, existing EMIs, requested amount, and tenure to show safe EMI budgets and indicative offers (`APR`, processing fee, cooling-off days).
- **KFS & Application Workflow**: Tracks applications from submission through KYC verification, Key Fact Statement (KFS) acceptance, disbursement, or cooling-off withdrawal.
- **AI Document Checklist Extraction**: Extracts applicant name, registration/GST number, and declared income/turnover from pasted or uploaded document details without fabricating unseen fields.

---

## Core Platform Capabilities

| Capability | Description |
| :--- | :--- |
| **Two-Way Voice & Chat AI** | Speak via microphone (Gemini audio transcription with browser SpeechRecognition fallback) and listen to spoken replies in **Hindi** or **English** (Gemini TTS with Web Speech API fallback). |
| **Multimodal File Analysis** | Upload **PDF**, **PPT/PPTX** (parsed via `jszip`), or **PNG** screenshots in both **Saarthi AI Assistant** and **Fraud Risk Shield**. |
| **Full Bilingual Support (EN / HI)** | Instant language toggle across the landing site, login portal, workspace tabs, charts, AI prompts, and spoken responses. |
| **Payment Modes Across All Personas** | Record and inspect transactions across **UPI**, **Card**, **Wallet**, and **Cash**. |
| **DPDP Consent & Audit Controls** | Granular toggles for Data Analytics, Voice & Document Processing, and Loan Evaluation consent, with a timestamped audit log. |
| **Interactive Ecosystem & Architecture** | Landing page includes interactive Ecosystem, Architecture, and AI Q&A previews with zero-clutter navigation. |

---

## Architecture Overview

```text
+-------------------------------------------------------------------+
|                   React 19 + Vite + Tailwind UI                   |
|  Landing Site | Auth Portal | 4 Persona Workspaces | Voice & Docs |
+---------------------------------+---------------------------------+
                                  |
                     HTTP / JSON  |  Firebase SDK (Auth + Firestore)
                                  v
+-------------------------------------------------------------------+
|                 Express Backend Server (server.ts)                |
|  - /api/ai/*          -> @google/genai (Gemini text, vision, TTS) |
|  - /api/loans/*       -> FOIR affordability engine                |
|  - /api/workspace/*   -> Demo session & workspace persistence     |
|  - PPTX XML Parser    -> jszip slide & speaker-note extraction    |
+-------------------------------------------------------------------+
```

### AI Grounding & Safety Guardrails

- **Personal Account Grounding**: Account-specific answers strictly cite verified figures from `VERIFIED_METRICS` or attached files—never fabricating sales, balances, or unseen document fields.
- **Comprehensive General & Procedural Q&A**: Answers general financial literacy, tax/GST, math/EMI calculations, application steps, and required document checklists in full.
- **Fraud Risk Guardrail**: Frames suspicious findings strictly as **risk indicators** paired with official Indian cybercrime reporting channels rather than legal accusations.

---

## API Endpoints

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check |
| `POST` | `/api/auth/email` | Demo workspace email sign-in / persona session |
| `GET` | `/api/workspace` | Load workspace profile, ledger, goals, loans, fraud checks & audit logs |
| `PATCH` | `/api/workspace/profile` | Update persona, business/profile settings, or DPDP consents |
| `POST` | `/api/workspace/seed` | Reset or switch persona sample workspace data |
| `POST` / `DELETE` | `/api/workspace/transactions` | Add or delete ledger transactions (`UPI`, `Card`, `Wallet`, `Cash`) |
| `POST` / `PATCH` | `/api/workspace/products` | Manage merchant/enterprise product inventory |
| `POST` / `PATCH` | `/api/workspace/goals` | Create or contribute to savings goals |
| `POST` / `PATCH` | `/api/workspace/loans` | Submit loan applications and advance KYC/KFS/disbursement status |
| `POST` | `/api/workspace/fraud-checks` | Save fraud risk assessment records |
| `POST` | `/api/workspace/audit-logs` | Append DPDP audit trail entries |
| `POST` | `/api/ai/assistant` | Bilingual AI assistant with PDF, PPT/PPTX, and PNG analysis |
| `POST` | `/api/ai/fraud-check` | AI + rule-based fraud scanner for text, URLs, PDF, PPT, and PNG files |
| `POST` | `/api/ai/document-extract` | Structured document field extraction for Loan Centre |
| `POST` | `/api/ai/student-insights` | Student & Customer Insights explanation and coaching |
| `POST` | `/api/ai/transcribe` | Hindi, English, and Hinglish audio transcription |
| `POST` | `/api/ai/tts` | Hindi & English text-to-speech audio synthesis |
| `POST` | `/api/loans/affordability` | Deterministic FOIR affordability & offer calculation |

---

## Project Structure

```text
.
├── index.html
├── metadata.json
├── package.json
├── server.ts                          # Express server + Gemini AI & workspace routes
├── firebase-blueprint.json
├── firestore.rules
├── src/
│   ├── App.tsx                        # Root routing, auth state & workspace data sync
│   ├── types.ts                       # Shared TypeScript interfaces & payment modes
│   ├── index.css                      # Tailwind CSS & brand button/surface utilities
│   ├── assets/images/                 # Hero and feature photography used in UI & README
│   ├── lib/
│   │   ├── analytics.ts               # Persona KPIs, insights & INR formatters
│   │   ├── firestoreData.ts           # Firestore queries & mutations
│   │   ├── i18n.ts                    # Complete English & Hindi translations
│   │   ├── mediaAssets.ts             # Image asset mappings
│   │   └── voicePlayer.ts             # Gemini TTS + browser speech playback
│   └── components/
│       ├── PaytmWebsite.tsx           # Public landing page, Ecosystem & Architecture explorer
│       ├── LoginPortal.tsx            # Firebase & demo email/persona authentication
│       ├── SaarthiAppWorkspace.tsx    # Authenticated 4-persona workspace shell
│       └── workspace/
│           ├── OverviewSection.tsx        # Persona overview & Cash/UPI/Card/Wallet ledger
│           ├── SaarthiAssistantPanel.tsx  # Bilingual voice/chat & PDF/PPT/PNG AI assistant
│           ├── FraudShieldSection.tsx     # SMS/URL & PDF/PPT/PNG fraud indicator scanner
│           ├── StudentInsightsSection.tsx # Student & Customer Insights + AI coach
│           ├── LoanCentreSection.tsx      # Affordability calculator, KFS & doc extraction
│           └── ConsentSection.tsx         # DPDP consent toggles & audit trail
```

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion
- **Backend**: Express.js (`tsx` / Node.js)
- **AI SDK**: `@google/genai` (server-side only)
- **Database & Auth**: Firebase Firestore & Firebase Authentication
- **File Processing**: `jszip` (`.pptx` slide & speaker-notes extraction), native PDF & PNG multimodal parts

---

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables** (see `.env.example`):
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   APP_URL="http://localhost:3000"
   ```

3. **Run the development server** (serves both Express API and Vite frontend on port `3000`):
   ```bash
   npm run dev
   ```

4. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   npm start
   ```
