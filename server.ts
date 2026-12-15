import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import JSZip from 'jszip';
import {
  createLoanRecord,
  getAccountWorkspace,
  mutateAccountWorkspace,
  registerOrLoginDemoAccount,
  seedDemoAccountData,
  verifySessionToken,
} from './server/demoAuthStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '20mb' }));

let cachedGeminiClient: GoogleGenAI | null = null;
let cachedTtsClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  if (!cachedGeminiClient) {
    cachedGeminiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedGeminiClient;
}

function getTtsGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in server secrets.');
  }
  if (!cachedTtsClient) {
    cachedTtsClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsClient;
}

function isTransientAiError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /(503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|temporarily|ECONNRESET|ETIMEDOUT|fetch failed)/i.test(
    msg,
  );
}

function isFatalConfigError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /(API_KEY_INVALID|PERMISSION_DENIED|INVALID_ARGUMENT|403\b|401\b)/i.test(msg);
}

function extractCleanAiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err ?? 'AI request failed');
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(raw)) {
    return { status: 403, message: 'AI service key error. Please verify GEMINI_API_KEY in Settings > Secrets.' };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message: 'AI rate limit reached temporarily. Please wait a few seconds and click Retry.',
    };
  }
  if (/503|UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return {
      status: 503,
      message: 'AI models are briefly busy due to high demand. Please retry in a moment.',
    };
  }
  return { status: 500, message: raw };
}

function parseModelJsonObject(rawText: string): Record<string, unknown> {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Empty AI response.');
  }
  const withoutFences = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    const direct = JSON.parse(withoutFences);
    if (direct && typeof direct === 'object' && !Array.isArray(direct)) {
      return direct as Record<string, unknown>;
    }
  } catch {
    // Fallback to extracting the outermost JSON object block
  }
  const firstBrace = withoutFences.indexOf('{');
  const lastBrace = withoutFences.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const sliced = withoutFences.slice(firstBrace, lastBrace + 1);
    const extracted = JSON.parse(sliced);
    if (extracted && typeof extracted === 'object' && !Array.isArray(extracted)) {
      return extracted as Record<string, unknown>;
    }
  }
  throw new Error('AI returned a non-JSON response.');
}

async function generateFastJsonWithFailover(params: {
  contents: Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'];
  systemInstruction?: string;
  responseSchema: Record<string, unknown>;
  preferStrongModel?: boolean;
  validate?: (parsed: Record<string, unknown>) => boolean;
}): Promise<Record<string, unknown>> {
  const ai = getGeminiClient();
  const attempts: Array<{ model: string; thinkingLevel: ThinkingLevel; delayMs: number }> = params.preferStrongModel
    ? [
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 0 },
        { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.LOW, delayMs: 200 },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.MEDIUM, delayMs: 600 },
      ]
    : [
        { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL, delayMs: 0 },
        { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW, delayMs: 250 },
        { model: 'gemini-3.5-flash-lite', thinkingLevel: ThinkingLevel.LOW, delayMs: 650 },
      ];

  let lastError: unknown;
  for (const attempt of attempts) {
    if (attempt.delayMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, attempt.delayMs));
    }
    try {
      const response = await ai.models.generateContent({
        model: attempt.model,
        contents: params.contents,
        config: {
          ...(params.systemInstruction ? { systemInstruction: params.systemInstruction } : {}),
          thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
          responseMimeType: 'application/json',
          responseSchema: params.responseSchema,
        },
      });
      const parsed = parseModelJsonObject(response.text ?? '');
      if (params.validate && !params.validate(parsed)) {
        throw new Error('AI returned an incomplete response.');
      }
      return parsed;
    } catch (err) {
      lastError = err;
      if (isFatalConfigError(err)) {
        throw err;
      }
      // Retry/fail over on transient upstream errors, malformed JSON, or incomplete responses
      if (!isTransientAiError(err) && attempt.delayMs > 0) {
        continue;
      }
    }
  }
  throw lastError;
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num) || 32));
}

function extractXmlTextRuns(xml: string): string {
  const paragraphs: string[] = [];
  const pMatches = xml.match(/<a:p\b[^>]*>[\s\S]*?<\/a:p>/g) ?? [];
  for (const p of pMatches) {
    const runs = Array.from(p.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) => decodeXmlEntities(m[1]));
    const line = runs.join('').replace(/\s+/g, ' ').trim();
    if (line) paragraphs.push(line);
  }
  if (paragraphs.length === 0) {
    const fallbackRuns = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) => decodeXmlEntities(m[1]));
    return fallbackRuns.join(' ').replace(/\s+/g, ' ').trim();
  }
  return paragraphs.join('\n');
}

async function extractPresentationText(base64Data: string, fileName: string): Promise<string> {
  const buffer = Buffer.from(base64Data, 'base64');
  const isZipArchive = buffer.length >= 4 && buffer[0] === 0x50 && buffer[1] === 0x4b;

  if (isZipArchive) {
    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const na = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
        const nb = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
        return na - nb;
      });

    if (slideFiles.length === 0) {
      throw new Error('No readable slides were found inside this presentation file.');
    }

    const slideSections: string[] = [];
    for (const slidePath of slideFiles) {
      const slideNum = slidePath.match(/slide(\d+)\.xml/i)?.[1] ?? '?';
      const slideXml = await zip.files[slidePath].async('string');
      const slideText = extractXmlTextRuns(slideXml);

      const notesPath = `ppt/notesSlides/notesSlide${slideNum}.xml`;
      let notesText = '';
      if (zip.files[notesPath]) {
        const notesXml = await zip.files[notesPath].async('string');
        notesText = extractXmlTextRuns(notesXml);
      }

      if (slideText || notesText) {
        slideSections.push(
          `Slide ${slideNum}:\n${slideText || '(Visual slide without plain text)'}${
            notesText ? `\nSpeaker Notes: ${notesText}` : ''
          }`,
        );
      }
    }

    const combined = slideSections.join('\n\n').slice(0, 60000);
    return combined || `Presentation "${fileName}" opened successfully (${slideFiles.length} slides), but slides contain only images or shapes without text.`;
  }

  // Legacy binary .ppt fallback: extract readable UTF-16LE and ASCII text runs
  const utf16 = buffer.toString('utf16le');
  const ascii = buffer.toString('latin1');
  const rawChunks = [
    ...(utf16.match(/[A-Za-z0-9\u0900-\u097F₹%.,:;!?()'"\-\s/]{6,}/g) ?? []),
    ...(ascii.match(/[A-Za-z0-9₹%.,:;!?()'"\-\s/]{8,}/g) ?? []),
  ];
  const noiseFilter = /^(Root Entry|PowerPoint Document|SummaryInformation|DocumentSummaryInformation|Current User|Calibri|Arial|Times New Roman|Cambria|Wingdings|Microsoft)/i;
  const cleaned = Array.from(
    new Set(
      rawChunks
        .map((s) => s.replace(/\s+/g, ' ').trim())
        .filter((s) => s.length >= 6 && /[A-Za-z\u0900-\u097F]{3,}/.test(s) && !noiseFilter.test(s)),
    ),
  )
    .slice(0, 220)
    .join('\n');

  if (!cleaned) {
    throw new Error('Legacy .ppt binary file has no extractable text. Please convert it to .pptx or .pdf and upload again.');
  }
  return `Extracted text from legacy PowerPoint "${fileName}":\n${cleaned.slice(0, 40000)}`;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'paytm-saarthi-ai-gateway', timestamp: new Date().toISOString() });
});

function requireDemoAuth(req: express.Request, res: express.Response): { uid: string; email: string } | null {
  const verified = verifySessionToken(req.headers.authorization);
  if (!verified) {
    res.status(401).json({ error: 'Authentication required. Please sign in again.' });
    return null;
  }
  return verified;
}

// Demo Email + Hashed Password Authentication (Persists account & data cleanly)
app.post('/api/auth/email', (req, res) => {
  try {
    const body = req.body ?? {};
    const result = registerOrLoginDemoAccount({
      mode: body.mode === 'login' ? 'login' : 'register',
      email: String(body.email ?? ''),
      password: String(body.password ?? ''),
      persona: ['small_merchant', 'large_business', 'consumer', 'student'].includes(body.persona)
        ? body.persona
        : 'small_merchant',
      language: body.language === 'hi' ? 'hi' : 'en',
      businessName: String(body.businessName ?? 'Paytm Saarthi Demo Account'),
      city: String(body.city ?? 'Jaipur'),
      consentPaymentData: Boolean(body.consentPaymentData ?? true),
      consentPosInventory: Boolean(body.consentPosInventory ?? true),
      consentLoanEvaluation: Boolean(body.consentLoanEvaluation ?? true),
      consentVoiceAndDocs: Boolean(body.consentVoiceAndDocs ?? true),
    });

    res.json({
      token: result.token,
      workspace: {
        uid: result.account.uid,
        email: result.account.email,
        profile: result.account.profile,
        transactions: result.account.transactions,
        products: result.account.products,
        goals: result.account.goals,
        loans: result.account.loans,
        fraudChecks: result.account.fraudChecks,
        auditLogs: result.account.auditLogs,
      },
    });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Authentication failed.' });
  }
});

app.get('/api/workspace', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const workspace = getAccountWorkspace(session.uid);
  if (!workspace) {
    res.status(404).json({ error: 'Account workspace not found.' });
    return;
  }
  res.json(workspace);
});

app.patch('/api/workspace/profile', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const body = req.body ?? {};
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    if (['small_merchant', 'large_business', 'consumer', 'student'].includes(body.persona)) {
      acc.profile.persona = body.persona;
    }
    if (body.language === 'en' || body.language === 'hi') {
      acc.profile.language = body.language;
    }
    if (typeof body.businessName === 'string' && body.businessName.trim()) {
      acc.profile.businessName = body.businessName.trim().slice(0, 120);
    }
    if (typeof body.city === 'string' && body.city.trim()) {
      acc.profile.city = body.city.trim().slice(0, 80);
    }
    if (typeof body.consentPaymentData === 'boolean') acc.profile.consentPaymentData = body.consentPaymentData;
    if (typeof body.consentPosInventory === 'boolean') acc.profile.consentPosInventory = body.consentPosInventory;
    if (typeof body.consentLoanEvaluation === 'boolean') acc.profile.consentLoanEvaluation = body.consentLoanEvaluation;
    if (typeof body.consentVoiceAndDocs === 'boolean') acc.profile.consentVoiceAndDocs = body.consentVoiceAndDocs;
    acc.profile.updatedAt = new Date().toISOString();
  });
  res.json(workspace);
});

app.post('/api/workspace/seed', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    seedDemoAccountData(acc);
  });
  res.json(workspace);
});

app.post('/api/workspace/transactions', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const body = req.body ?? {};
  const amount = Number(body.amount);
  if (!amount || amount <= 0) {
    res.status(400).json({ error: 'Amount must be greater than zero.' });
    return;
  }
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    acc.transactions.unshift({
      id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: acc.uid,
      persona: ['small_merchant', 'large_business', 'consumer', 'student'].includes(body.persona)
        ? body.persona
        : acc.profile.persona,
      type: ['sale', 'expense', 'refund'].includes(body.type) ? body.type : 'sale',
      amount: Math.min(100000000, amount),
      category: String(body.category ?? 'General').slice(0, 60),
      outlet: String(body.outlet ?? 'Main Counter').slice(0, 80),
      paymentMode: ['UPI', 'Paytm Soundbox', 'QR', 'Card', 'NetBanking', 'Cash'].includes(body.paymentMode)
        ? body.paymentMode
        : 'UPI',
      note: String(body.note ?? '').slice(0, 180),
      dayLabel: String(body.dayLabel ?? 'Today').slice(0, 32),
      hourBucket: Math.min(23, Math.max(0, Math.round(Number(body.hourBucket) || 12))),
      createdAt: new Date().toISOString(),
    });
  });
  res.json(workspace);
});

app.delete('/api/workspace/transactions/:id', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    acc.transactions = acc.transactions.filter((t) => t.id !== req.params.id);
  });
  res.json(workspace);
});

app.post('/api/workspace/products', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const body = req.body ?? {};
  const now = new Date().toISOString();
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    acc.products.unshift({
      id: `prod_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: acc.uid,
      name: String(body.name ?? 'Item').slice(0, 80),
      category: String(body.category ?? 'General').slice(0, 50),
      unitPrice: Math.max(0, Number(body.unitPrice) || 0),
      unitsSoldWeek: Math.max(0, Number(body.unitsSoldWeek) || 0),
      stockLeft: Math.max(0, Number(body.stockLeft) || 0),
      velocity: ['best_seller', 'steady', 'slow_moving'].includes(body.velocity) ? body.velocity : 'steady',
      createdAt: now,
      updatedAt: now,
    });
  });
  res.json(workspace);
});

app.patch('/api/workspace/products/:id', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const stockLeft = Math.max(0, Math.round(Number(req.body?.stockLeft) || 0));
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    const item = acc.products.find((p) => p.id === req.params.id);
    if (item) {
      item.stockLeft = stockLeft;
      item.updatedAt = new Date().toISOString();
    }
  });
  res.json(workspace);
});

app.post('/api/workspace/goals', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const body = req.body ?? {};
  const now = new Date().toISOString();
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    acc.goals.unshift({
      id: `goal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: acc.uid,
      persona: body.persona === 'student' ? 'student' : 'consumer',
      title: String(body.title ?? 'Savings Goal').slice(0, 80),
      category: String(body.category ?? 'Budget').slice(0, 50),
      targetAmount: Math.max(100, Number(body.targetAmount) || 10000),
      savedAmount: Math.max(0, Number(body.savedAmount) || 0),
      monthlyLimit: Math.max(0, Number(body.monthlyLimit) || 5000),
      createdAt: now,
      updatedAt: now,
    });
  });
  res.json(workspace);
});

app.patch('/api/workspace/goals/:id', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const savedAmount = Math.max(0, Math.round(Number(req.body?.savedAmount) || 0));
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    const goal = acc.goals.find((g) => g.id === req.params.id);
    if (goal) {
      goal.savedAmount = savedAmount;
      goal.updatedAt = new Date().toISOString();
    }
  });
  res.json(workspace);
});

app.post('/api/workspace/loans', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const body = req.body ?? {};
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    const record = createLoanRecord(acc.uid, body);
    acc.loans.unshift(record);
    acc.auditLogs.unshift({
      id: `audit_${Date.now()}`,
      ownerId: acc.uid,
      action: 'Loan Application Submitted',
      purpose: 'Loan Centre (RBI LSP Flow)',
      details: `Applied for ₹${record.requestedAmount.toLocaleString('en-IN')} ${record.loanType} loan via ${record.lenderName}`,
      createdAt: new Date().toISOString(),
    });
  });
  res.json(workspace);
});

app.patch('/api/workspace/loans/:id', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const { status, kfsAccepted } = req.body ?? {};
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    const loan = acc.loans.find((l) => l.id === req.params.id);
    if (!loan || loan.status === 'disbursed' || loan.status === 'withdrawn') return;
    if (['kyc_verified', 'kfs_accepted', 'disbursed', 'withdrawn'].includes(status)) {
      loan.status = status;
      if (typeof kfsAccepted === 'boolean') loan.kfsAccepted = kfsAccepted;
      loan.updatedAt = new Date().toISOString();
    }
  });
  res.json(workspace);
});

app.post('/api/workspace/fraud-checks', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const body = req.body ?? {};
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    acc.fraudChecks.unshift({
      id: `fraud_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: acc.uid,
      inputText: String(body.inputText ?? '').slice(0, 600),
      riskLevel: ['low', 'medium', 'high'].includes(body.riskLevel) ? body.riskLevel : 'low',
      summary: String(body.summary ?? 'Risk Indicator Check').slice(0, 400),
      createdAt: new Date().toISOString(),
    });
  });
  res.json(workspace);
});

app.post('/api/workspace/audit-logs', (req, res) => {
  const session = requireDemoAuth(req, res);
  if (!session) return;
  const body = req.body ?? {};
  const workspace = mutateAccountWorkspace(session.uid, (acc) => {
    acc.auditLogs.unshift({
      id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      ownerId: acc.uid,
      action: String(body.action ?? 'Activity').slice(0, 80),
      purpose: String(body.purpose ?? 'Workspace').slice(0, 120),
      details: String(body.details ?? '').slice(0, 240),
      createdAt: new Date().toISOString(),
    });
  });
  res.json(workspace);
});

// 1. Grounded Hindi / English / Hinglish AI Assistant + PDF / PPT / PNG Multimodal Analysis
app.post('/api/ai/assistant', async (req, res) => {
  try {
    const {
      question,
      language = 'en',
      replyLanguage = 'auto',
      persona = 'small_merchant',
      verifiedMetrics,
      attachment,
    } = req.body ?? {};

    const hasAttachment = Boolean(
      attachment && typeof attachment === 'object' && typeof attachment.dataBase64 === 'string' && attachment.dataBase64.length > 0,
    );
    const questionStr = typeof question === 'string' ? question.trim() : '';
    const effectiveQuestion =
      questionStr.length >= 1
        ? questionStr
        : hasAttachment
          ? language === 'hi'
            ? 'इस अपलोड की गई फ़ाइल का विश्लेषण करें और मुख्य बिंदु समझाएं।'
            : 'Analyze this uploaded file and explain the key points clearly.'
          : '';

    if (!effectiveQuestion) {
      res.status(400).json({ error: 'Please enter a question or attach a PDF, PPT, or PNG file.' });
      return;
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    let attachmentLabel = '';

    if (hasAttachment) {
      const fileName = String(attachment.fileName ?? 'uploaded-file').slice(0, 140);
      const rawMime = String(attachment.mimeType ?? '').toLowerCase();
      const lowerName = fileName.toLowerCase();
      const base64Data = String(attachment.dataBase64);

      if (base64Data.length > 15_000_000) {
        res.status(400).json({ error: 'Uploaded file is too large. Please keep files under 10 MB.' });
        return;
      }

      if (rawMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
        parts.push({ inlineData: { mimeType: 'application/pdf', data: base64Data } });
        attachmentLabel = `Attached PDF document: "${fileName}"`;
      } else if (
        rawMime === 'image/png' ||
        rawMime === 'image/jpeg' ||
        rawMime === 'image/webp' ||
        /\.(png|jpe?g|webp)$/i.test(lowerName)
      ) {
        const safeImgMime = rawMime.startsWith('image/') ? rawMime : 'image/png';
        parts.push({ inlineData: { mimeType: safeImgMime, data: base64Data } });
        attachmentLabel = `Attached PNG/image: "${fileName}"`;
      } else if (
        lowerName.endsWith('.pptx') ||
        lowerName.endsWith('.ppt') ||
        rawMime.includes('presentation') ||
        rawMime.includes('powerpoint')
      ) {
        const slideText = await extractPresentationText(base64Data, fileName);
        parts.push({ text: `ATTACHED PRESENTATION ("${fileName}"):\n${slideText}` });
        attachmentLabel = `Attached PowerPoint presentation: "${fileName}"`;
      } else {
        res.status(400).json({ error: 'Unsupported file format. Please upload PDF, PPT/PPTX, or PNG.' });
        return;
      }
    }

    const langRule =
      replyLanguage === 'hi'
        ? 'Respond strictly in clear, natural Hindi (Devanagari script) suitable for speaking aloud.'
        : replyLanguage === 'en'
          ? 'Respond strictly in clear, concise English suitable for speaking aloud.'
          : `Understand English, Hindi (Devanagari), and Hinglish. If the user wrote/spoke in Hindi or Hinglish (or UI language='hi'), reply in clear, natural Hindi (Devanagari) so voice output sounds natural; if asked in English, reply in crisp English.`;

    const systemInstruction = `You are Paytm Saarthi AI, a knowledgeable, helpful financial, business, student, and everyday Q&A assistant for India.
RULES:
1. Always answer EVERY part of the user's question directly and completely! Never refuse or skip general knowledge, financial concepts (UPI, GST, ITR, EMI, SIP, RD, FD, APR, Mudra, CIBIL, education loans, moratorium), application processes, required document checklists, math/percentage/margin calculations, business tips, study/career help, or everyday Q&A just because a topic is not in VERIFIED_METRICS.
2. Processes, Eligibility & Required Documents: Whenever the user asks about a process, steps, eligibility, or required documents (for example: Education Loan, Vidya Lakshmi portal, Mudra/MSME loan, KYC, GST, scholarship, bank account, or ITR), ALWAYS provide:
   (a) the clear step-by-step application-to-disbursement process in numbered lines inside "answer" (e.g., Admission -> Portal/Bank application -> Document & co-applicant verification -> Sanction & Key Fact Statement -> Disbursement to institute -> Moratorium & Repayment), and
   (b) the complete categorized checklist of standard required documents (for Education Loan: Student KYC [PAN, Aadhaar, photos], Academic records [10th/12th/degree marksheets, entrance scorecard], Admission/offer letter & itemized fee schedule, Co-applicant/parent KYC & income proof [salary slips/Form 16 or ITR, last 6 months bank statements], and collateral/guarantor documents if required for higher loan amounts).
   Note briefly that exact rules/limits vary by bank/lender, without withholding standard steps or documents.
3. Personal Account & File Integrity: Only restrict numbers to VERIFIED_METRICS or an attached file when the user asks about their OWN personal sales, expenses, stock, outlets, balances, or attached file contents—never fabricate personal account totals or unseen file numbers. If a personal metric they asked about is missing, briefly note what is not connected AND still explain the concept/process/formula.
4. For calculations or hypothetical examples (like EMI, GST, profit margin, savings growth), clearly compute the result using standard formulas and state the assumptions used.
5. Structure "evidenceUsed" (key factual points, process stages, or exact VERIFIED_METRICS/file facts) and "suggestions" (required documents checklist and/or practical next steps). When answering procedural or document questions, include up to 5-8 clear bullet points in "evidenceUsed" and "suggestions" so nothing important is cut off.
6. ${langRule}
7. NEVER guarantee loan approval, conceal costs, or pressure borrowing.
8. ${
      hasAttachment
        ? 'Examine the attached file carefully (text, numbers, charts, tables, or slides) and connect insights with VERIFIED_METRICS where relevant.'
        : 'For simple questions, keep "answer" concise (2-4 sentences). For multi-part, how-to, process, or required-documents questions, write a clear, structured multi-line answer covering every requested part completely.'
    } Tailor tone for persona: ${persona}.`;

    const promptText = `UI Language: ${language} | Reply Language Preference: ${replyLanguage} | Persona: ${persona}
${attachmentLabel ? `${attachmentLabel}\n` : ''}Question: ${effectiveQuestion}
VERIFIED_METRICS: ${JSON.stringify(verifiedMetrics ?? {})}`;

    parts.push({ text: promptText });

    const parsed = await generateFastJsonWithFailover({
      contents: hasAttachment ? { parts } : promptText,
      systemInstruction,
      preferStrongModel: true,
      validate: (obj) => typeof obj.answer === 'string' && obj.answer.trim().length > 0,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          answer: {
            type: Type.STRING,
            description: 'Complete, helpful response in Hindi, English, or Hinglish answering every part of the question (including numbered process steps and document lists when asked).',
          },
          languageDetected: {
            type: Type.STRING,
            description: 'Detected query language: English, Hindi, or Hinglish.',
          },
          evidenceUsed: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-8 key facts, process stages, formula steps, or observed figures from VERIFIED_METRICS/attachment.',
          },
          suggestions: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-8 required document items, checklist items, or practical next steps.',
          },
        },
        required: ['answer', 'languageDetected', 'evidenceUsed', 'suggestions'],
      },
    });

    const normalizedAnswer = typeof parsed.answer === 'string' ? parsed.answer.trim() : '';
    const normalizedEvidence = Array.isArray(parsed.evidenceUsed)
      ? parsed.evidenceUsed.map((item) => String(item ?? '').trim()).filter(Boolean)
      : [];
    const normalizedSuggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions.map((item) => String(item ?? '').trim()).filter(Boolean)
      : [];

    res.json({
      answer: normalizedAnswer,
      languageDetected:
        typeof parsed.languageDetected === 'string' && parsed.languageDetected.trim()
          ? parsed.languageDetected.trim()
          : language === 'hi'
            ? 'Hindi'
            : 'English',
      evidenceUsed: normalizedEvidence,
      suggestions: normalizedSuggestions,
    });
  } catch (err) {
    const clean = extractCleanAiError(err);
    console.error('Gemini assistant error:', err instanceof Error ? err.message : clean.message);
    res.status(clean.status).json({ error: clean.message });
  }
});

// 2. Fraud Awareness & Risk Indicator Scanner (PDF Page 11 + PDF / PPT / PNG Upload)
app.post('/api/ai/fraud-check', async (req, res) => {
  try {
    const { inputText = '', language = 'en', attachment } = req.body ?? {};
    const hasAttachment = Boolean(
      attachment && typeof attachment === 'object' && typeof attachment.dataBase64 === 'string' && attachment.dataBase64.length > 0,
    );
    const text = typeof inputText === 'string' ? inputText.trim() : '';

    if (text.length < 3 && !hasAttachment) {
      res.status(400).json({ error: 'Please paste an SMS, message, or URL, or upload a PDF, PPT, or PNG file to evaluate.' });
      return;
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    let attachmentLabel = '';
    let extraHeuristicText = '';

    if (hasAttachment) {
      const fileName = String(attachment.fileName ?? 'uploaded-file').slice(0, 140);
      const rawMime = String(attachment.mimeType ?? '').toLowerCase();
      const lowerName = fileName.toLowerCase();
      const base64Data = String(attachment.dataBase64);

      if (base64Data.length > 15_000_000) {
        res.status(400).json({ error: 'Uploaded file is too large. Please keep files under 10 MB.' });
        return;
      }

      if (rawMime === 'application/pdf' || lowerName.endsWith('.pdf')) {
        parts.push({ inlineData: { mimeType: 'application/pdf', data: base64Data } });
        attachmentLabel = `Attached PDF document: "${fileName}"`;
      } else if (
        rawMime === 'image/png' ||
        rawMime === 'image/jpeg' ||
        rawMime === 'image/webp' ||
        /\.(png|jpe?g|webp)$/i.test(lowerName)
      ) {
        const safeImgMime = rawMime.startsWith('image/') ? rawMime : 'image/png';
        parts.push({ inlineData: { mimeType: safeImgMime, data: base64Data } });
        attachmentLabel = `Attached PNG/image screenshot: "${fileName}"`;
      } else if (
        lowerName.endsWith('.pptx') ||
        lowerName.endsWith('.ppt') ||
        rawMime.includes('presentation') ||
        rawMime.includes('powerpoint')
      ) {
        const slideText = await extractPresentationText(base64Data, fileName);
        extraHeuristicText = slideText;
        parts.push({ text: `ATTACHED PRESENTATION ("${fileName}"):\n${slideText}` });
        attachmentLabel = `Attached PowerPoint presentation: "${fileName}"`;
      } else {
        res.status(400).json({ error: 'Unsupported file format. Please upload PDF, PPT/PPTX, or PNG.' });
        return;
      }
    }

    const combinedForRules = `${text}\n${extraHeuristicText}`;
    const ruleSignals: string[] = [];
    if (/(otp|pin|upi pin|cvv|mpin)/i.test(combinedForRules)) ruleSignals.push('Requests confidential PIN, OTP, or CVV');
    if (/(bit\.ly|tinyurl|t\.co|cutt\.ly|apk|ngrok)/i.test(combinedForRules)) ruleSignals.push('Contains shortened URL or unverified APK download link');
    if (/(kyc|suspend|block|deactivat|24 hours|immediately|urgent)/i.test(combinedForRules)) ruleSignals.push('Uses artificial urgency or account-suspension threat');
    if (/(lottery|prize|cashback won|claim reward|collect request)/i.test(combinedForRules)) ruleSignals.push('Unsolicited prize, lottery, or collect-money lure');

    const systemInstruction = `You are the Paytm Saarthi AI Fraud Awareness Assistant.
CRITICAL GUARDRAIL: Frame alerts strictly as "risk indicators", NEVER as unsupported accusations.
${
  hasAttachment
    ? 'Inspect the uploaded PDF, presentation slides, or PNG screenshot carefully for phishing URLs, fake KYC/tax/bank notices, UPI collect-request lures, PIN/OTP requests, urgency language, impersonation markers, or payment-receipt anomalies.'
    : ''
}
Explain clearly why risk indicators were raised (or why content appears low-risk) and list safe next steps (1930 helpline, cybercrime.gov.in, Chakshu portal, Paytm 24x7 Help).
Respond concisely in ${language === 'hi' ? 'simple Hindi (Devanagari)' : 'clear English'}.`;

    const promptText = `${attachmentLabel ? `${attachmentLabel}\n` : ''}Message / Notes: "${text || 'Inspect attached file for fraud or phishing risk indicators.'}"\nSIGNALS: ${JSON.stringify(ruleSignals)}`;
    parts.push({ text: promptText });

    const parsed = await generateFastJsonWithFailover({
      contents: hasAttachment ? { parts } : promptText,
      systemInstruction,
      preferStrongModel: hasAttachment,
      validate: (obj) => typeof obj.headline === 'string' && obj.headline.trim().length > 0,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskLevel: { type: Type.STRING, description: 'low, medium, or high' },
          headline: { type: Type.STRING, description: 'Short risk-indicator headline.' },
          reasons: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Specific observable indicators explaining why an alert was raised.',
          },
          safeNextSteps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Actionable safety and official reporting steps.',
          },
        },
        required: ['riskLevel', 'headline', 'reasons', 'safeNextSteps'],
      },
    });

    const normalizedRisk = ['low', 'medium', 'high'].includes(String(parsed.riskLevel).toLowerCase())
      ? String(parsed.riskLevel).toLowerCase()
      : ruleSignals.length >= 2
        ? 'high'
        : ruleSignals.length === 1
          ? 'medium'
          : 'low';

    res.json({
      riskLevel: normalizedRisk,
      headline: (typeof parsed.headline === 'string' && parsed.headline.trim()) || 'Risk Indicator Assessment',
      reasons: Array.isArray(parsed.reasons)
        ? parsed.reasons.map((item) => String(item ?? '').trim()).filter(Boolean)
        : ruleSignals,
      safeNextSteps: Array.isArray(parsed.safeNextSteps)
        ? parsed.safeNextSteps.map((item) => String(item ?? '').trim()).filter(Boolean)
        : [],
    });
  } catch (err) {
    const clean = extractCleanAiError(err);
    console.error('Gemini fraud-check error:', err instanceof Error ? err.message : clean.message);
    res.status(clean.status).json({ error: clean.message });
  }
});

// 3. Loan Centre Document Extraction & Checklist Verification (PDF Page 8 & 12)
app.post('/api/ai/document-extract', async (req, res) => {
  try {
    const { documentType = 'business_gst', rawText = '', imageBase64, mimeType, language = 'en' } = req.body ?? {};
    if (!rawText && !imageBase64) {
      res.status(400).json({ error: 'Provide document text or upload a document image to extract.' });
      return;
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    if (imageBase64 && mimeType) {
      parts.push({ inlineData: { mimeType, data: imageBase64 } });
    }
    parts.push({
      text: `Extract key structured fields from this ${documentType} document for Loan Centre form-filling assistance.
Do NOT invent fields not visible in the source. If missing, return "Not visible in document".
Language: ${language === 'hi' ? 'Hindi' : 'English'}.
Text: ${rawText}`,
    });

    const parsed = await generateFastJsonWithFailover({
      contents: { parts },
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          applicantName: { type: Type.STRING },
          identifierOrRegNo: { type: Type.STRING },
          declaredIncomeOrTurnover: { type: Type.STRING },
          completenessStatus: { type: Type.STRING },
          checklistNotes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          'applicantName',
          'identifierOrRegNo',
          'declaredIncomeOrTurnover',
          'completenessStatus',
          'checklistNotes',
        ],
      },
    });

    res.json(parsed);
  } catch (err) {
    const clean = extractCleanAiError(err);
    console.error('Gemini document-extract error:', err instanceof Error ? err.message : clean.message);
    res.status(clean.status).json({ error: clean.message });
  }
});

// 3b. Student & Customer Insights AI Explanation & Personalized Feedback
app.post('/api/ai/student-insights', async (req, res) => {
  try {
    const { language = 'en', focus = 'overall', persona = 'student', summary } = req.body ?? {};
    if (!summary || typeof summary !== 'object') {
      res.status(400).json({ error: 'Insight metrics are required.' });
      return;
    }

    const isConsumer = persona === 'consumer';
    const systemInstruction = isConsumer
      ? `You are Paytm Customer Saarthi AI, a supportive personal and household finance coach in India.
STRICT RULES:
1. NEVER invent rupee amounts, targets, or percentages. Only cite exact numbers present in INSIGHT_DATA.
2. Explain clearly what the customer's expense and savings charts show, then give constructive, practical feedback tailored to the requested focus: ${focus}.
3. Respond in ${language === 'hi' ? 'simple, encouraging Hindi' : 'clear, encouraging English'}.
4. Never encourage unnecessary borrowing; prioritize household budgeting, recurring expense control, emergency buffers, and steady goal savings.`
      : `You are Paytm Student Saarthi AI, a supportive financial literacy coach for college students in India.
STRICT RULES:
1. NEVER invent rupee amounts, targets, or percentages. Only cite exact numbers present in INSIGHT_DATA.
2. Explain clearly what the student's expense and savings charts show, then give constructive, practical feedback tailored to the requested focus: ${focus}.
3. Respond in ${language === 'hi' ? 'simple, encouraging Hindi' : 'clear, encouraging English'}.
4. Never encourage unnecessary borrowing; prioritize budgeting, hostel/campus expense control, and steady goal savings.`;

    const prompt = `UI Language: ${language} | Persona: ${persona} | Focus: ${focus}
INSIGHT_DATA: ${JSON.stringify(summary)}`;

    const parsed = await generateFastJsonWithFailover({
      contents: prompt,
      systemInstruction,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          statusLabel: {
            type: Type.STRING,
            description: 'Short 2-4 word assessment label (e.g., Strong Savings Pace, Expense-Heavy Week).',
          },
          overviewExplanation: {
            type: Type.STRING,
            description: '2-3 crisp sentences explaining what the expense & savings charts show using exact numbers.',
          },
          spendingFeedback: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-3 constructive feedback points on student spending categories and allowance limits.',
          },
          savingsFeedback: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: '2-3 actionable tips to improve savings rate and reach active student goals.',
          },
          nextWeekAction: {
            type: Type.STRING,
            description: 'One concrete step the student can take this week.',
          },
        },
        required: ['statusLabel', 'overviewExplanation', 'spendingFeedback', 'savingsFeedback', 'nextWeekAction'],
      },
    });

    res.json(parsed);
  } catch (err) {
    const clean = extractCleanAiError(err);
    console.error('Gemini student-insights error:', err instanceof Error ? err.message : clean.message);
    res.status(clean.status).json({ error: clean.message });
  }
});

// 3c. Voice Speech-to-Text Transcription (Hindi, English & Hinglish)
app.post('/api/ai/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/webm', languageHint = 'auto' } = req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio recording data is required.' });
      return;
    }

    // gemini-3.5-transcribe requires v1beta (SDK 3.0+ defaults to v1).
    const audioAi = getTtsGeminiClient();
    const safeMime = typeof mimeType === 'string' && mimeType.startsWith('audio/') ? mimeType.split(';')[0] : 'audio/webm';
    const promptText =
      languageHint === 'hi'
        ? 'Transcribe this spoken question verbatim in Hindi or Hinglish as plain text only. Do not add quotes or commentary.'
        : languageHint === 'en'
          ? 'Transcribe this spoken question verbatim in English as plain text only. Do not add quotes or commentary.'
          : 'Transcribe this spoken financial question verbatim in its spoken language (Hindi, English, or Hinglish) as plain text only. Do not add quotes or commentary.';

    const contents = {
      parts: [
        {
          inlineData: {
            mimeType: safeMime,
            data: audioBase64,
          },
        },
        { text: promptText },
      ],
    };

    const modelsToTry = ['gemini-3.5-transcribe', 'gemini-4-hydrogen'];
    let transcript = '';
    let lastErr: unknown;

    for (const model of modelsToTry) {
      try {
        const response = await audioAi.models.generateContent({
          model,
          contents,
        });
        transcript = (response.text ?? '').trim();
        lastErr = undefined;
        break;
      } catch (err) {
        lastErr = err;
        if (!isTransientAiError(err) && model === modelsToTry[modelsToTry.length - 1]) {
          throw err;
        }
      }
    }

    if (lastErr) {
      throw lastErr;
    }

    if (!transcript) {
      res.status(422).json({ error: 'Could not hear speech clearly. Please speak closer to your microphone and try again.' });
      return;
    }
    const hasDevanagari = /[\u0900-\u097F]/.test(transcript);
    res.json({
      transcript,
      detectedLanguage: hasDevanagari ? 'hi' : 'en',
    });
  } catch (err) {
    const clean = extractCleanAiError(err);
    console.error('Gemini transcribe error:', err instanceof Error ? err.message : clean.message);
    res.status(clean.status).json({ error: clean.message });
  }
});

// 3d. Voice Text-to-Speech (Natural Hindi & English Voice Reply)
app.post('/api/ai/tts', async (req, res) => {
  try {
    const { text, language = 'en' } = req.body ?? {};
    if (!text || typeof text !== 'string' || text.trim().length < 2) {
      res.status(400).json({ error: 'Text is required for speech generation.' });
      return;
    }

    const ttsAi = getTtsGeminiClient();
    const cleanText = text.trim().slice(0, 1200);
    const style =
      language === 'hi'
        ? 'Warm, clear, helpful Indian Hindi assistant voice, natural conversational pace'
        : 'Warm, clear, helpful Indian English financial assistant voice, crisp pronunciation';

    let base64Audio: string | undefined;
    let lastErr: unknown;
    for (let attempt = 0; attempt < 2; attempt++) {
      if (attempt > 0) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      try {
        const response = await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanText,
                  speechMetadata: {
                    style,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: 'Kore' },
              },
            },
          },
        });
        base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        lastErr = undefined;
        break;
      } catch (err) {
        lastErr = err;
        if (!isTransientAiError(err)) {
          throw err;
        }
      }
    }

    if (lastErr) {
      throw lastErr;
    }

    if (!base64Audio) {
      res.status(502).json({ error: 'Voice audio could not be generated.' });
      return;
    }

    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
    });
  } catch (err) {
    const clean = extractCleanAiError(err);
    console.error('Gemini TTS error:', err instanceof Error ? err.message : clean.message);
    res.status(clean.status).json({ error: clean.message });
  }
});

// 4. Deterministic RBI Digital Lending 2025 Affordability & Partner Offers (PDF Page 12 & 14)
app.post('/api/loans/affordability', (req, res) => {
  const { loanType = 'business', monthlyIncome = 50000, existingEmis = 0, requestedAmount = 100000, tenureMonths = 12 } =
    req.body ?? {};

  const income = Math.max(5000, Number(monthlyIncome) || 50000);
  const existing = Math.max(0, Number(existingEmis) || 0);
  const amount = Math.max(5000, Math.min(5000000, Number(requestedAmount) || 100000));
  const tenure = Math.max(3, Math.min(120, Number(tenureMonths) || 12));

  // Standard Indian lending FOIR assumption: max 45% of monthly income toward total EMIs
  const maxSafeEmiBudget = Math.max(0, Math.round(income * 0.45 - existing));

  const partnerCatalog = [
    {
      id: 'lender_hdfc_nbfc',
      lenderName: 'Suryodaya FinServe NBFC Ltd.',
      lenderRegId: 'RBI-NBFC-ND-SI-04921',
      loanTypes: ['business', 'personal', 'health'],
      aprByType: { business: 15.5, personal: 14.2, health: 12.8, education: 11.5 },
      feePercent: 1.5,
      coolingOffDays: 3,
      grievanceOfficer: 'nodal.grievance@suryodayafin.example.in · +91-1800-419-0021',
    },
    {
      id: 'lender_bharat_bank',
      lenderName: 'NavBharat Scheduled Commercial Bank',
      lenderRegId: 'RBI-SCB-1988-204',
      loanTypes: ['personal', 'education', 'business', 'health'],
      aprByType: { business: 13.9, personal: 13.2, health: 11.9, education: 9.8 },
      feePercent: 1.0,
      coolingOffDays: 5,
      grievanceOfficer: 'rbi.nodal@navbharatbank.example.in · +91-1800-202-5588',
    },
    {
      id: 'lender_vidya_credit',
      lenderName: 'VidyaSetu Education & Health Finance Ltd.',
      lenderRegId: 'RBI-NBFC-ICC-08814',
      loanTypes: ['education', 'health'],
      aprByType: { business: 16.0, personal: 14.8, health: 11.2, education: 9.4 },
      feePercent: 0.75,
      coolingOffDays: 7,
      grievanceOfficer: 'care@vidyasetufin.example.in · +91-1800-103-7741',
    },
  ];

  const calcEmi = (p: number, apr: number, n: number) => {
    const r = apr / 12 / 100;
    const f = Math.pow(1 + r, n);
    return Math.round((p * r * f) / (f - 1));
  };

  const offers = partnerCatalog
    .filter((l) => l.loanTypes.includes(loanType))
    .map((l) => {
      const aprPercent = l.aprByType[loanType as keyof typeof l.aprByType] ?? 14.5;
      const estimatedEmi = calcEmi(amount, aprPercent, tenure);
      const processingFee = Math.round((amount * l.feePercent) / 100);
      const totalRepayment = estimatedEmi * tenure + processingFee;
      const totalInterest = Math.max(0, estimatedEmi * tenure - amount);
      return {
        id: l.id,
        lenderName: l.lenderName,
        lenderRegId: l.lenderRegId,
        loanType,
        aprPercent,
        processingFee,
        minAmount: 10000,
        maxAmount: 2500000,
        minTenure: 3,
        maxTenure: 60,
        coolingOffDays: l.coolingOffDays,
        estimatedEmi,
        totalInterest,
        totalRepayment,
        grievanceOfficer: l.grievanceOfficer,
        kfsHighlights: [
          `Regulated Lender: ${l.lenderName} (${l.lenderRegId})`,
          `All-inclusive APR: ${aprPercent}% p.a. | Processing Fee: ₹${processingFee.toLocaleString('en-IN')}`,
          `Cooling-Off Period: ${l.coolingOffDays} days (exit with proportionate APR only, zero penalty)`,
          'Paytm Saarthi AI acts strictly as a facilitator/LSP interface; final underwriting & disbursement rest with the regulated lender.',
        ],
      };
    });

  const lowestEmi = offers.length > 0 ? Math.min(...offers.map((o) => o.estimatedEmi)) : 0;
  const isAffordable = lowestEmi > 0 && lowestEmi <= maxSafeEmiBudget;

  res.json({
    assumptions: {
      monthlyIncome: income,
      existingEmis: existing,
      foirCapPercent: 45,
      maxSafeEmiBudget,
      requestedAmount: amount,
      tenureMonths: tenure,
    },
    indicativeStatus: isAffordable ? 'within_indicative_budget' : 'stretch_warning',
    offers,
    disclaimer:
      'Indicative affordability uses a 45% Fixed Obligation to Income Ratio (FOIR) assumption. Actual eligibility, KYC, underwriting, and disbursement are solely determined by the RBI-regulated lending partner.',
  });
});

async function startServer() {
  const PORT = Number(process.env.PORT) || 3000;
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Paytm Saarthi AI Gateway running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
