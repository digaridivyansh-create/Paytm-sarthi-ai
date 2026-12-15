import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  FileUp,
  Image as ImageIcon,
  Mic,
  MicOff,
  Presentation,
  RotateCw,
  Send,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { AppLanguage, PersonaType, VerifiedMetricsSummary } from '../../types';
import { UI_COPY } from '../../lib/i18n';
import { speakSaarthiText, stopSaarthiVoice } from '../../lib/voicePlayer';

interface AssistantReply {
  answer: string;
  languageDetected: string;
  evidenceUsed: string[];
  suggestions: string[];
}

interface AttachedDocument {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  kind: 'pdf' | 'ppt' | 'png';
  previewUrl?: string;
}

interface SaarthiAssistantPanelProps {
  language: AppLanguage;
  persona: PersonaType;
  verifiedMetrics: VerifiedMetricsSummary;
  consentVoiceAndDocs: boolean;
  onLogQuery: (question: string) => Promise<void>;
}

const PERSONA_CHIPS: Record<AppLanguage, Record<PersonaType, string[]>> = {
  en: {
    small_merchant: [
      'Aaj meri dukaan ki sale kaisi rahi?',
      'Which product sold the most this week?',
      'Mera business kal se better hai kya?',
    ],
    large_business: [
      'Compare my outlets and highlight net margin.',
      'Which branch leads revenue today?',
      'Are there any slow-moving products or refund risks?',
    ],
    consumer: [
      'Mere total kharch aur savings goal ka summary batao.',
      'How can I build a 3-month emergency fund?',
      'Explain APR vs flat interest rate in simple Hindi.',
    ],
    student: [
      'Education loan mein moratorium kya hota hai?',
      'Education loan process and required documents?',
      'Check my student savings progress and monthly limit.',
    ],
  },
  hi: {
    small_merchant: [
      'आज मेरी दुकान की बिक्री कैसी रही?',
      'इस सप्ताह कौन सा प्रोडक्ट सबसे ज़्यादा बिका?',
      'क्या मेरा बिज़नेस कल से बेहतर चल रहा है?',
    ],
    large_business: [
      'मेरे सभी आउटलेट्स की तुलना करें और नेट मार्जिन बताएं।',
      'आज किस ब्रांच से सबसे अधिक राजस्व आया?',
      'क्या कोई धीमी गति वाला स्टॉक या रिफंड जोखिम है?',
    ],
    consumer: [
      'मेरे कुल खर्च और बचत लक्ष्य का सारांश बताएं।',
      'मैं 3 महीने का इमरजेंसी फंड कैसे बना सकता हूँ?',
      'सरल हिन्दी में APR और फ्लैट ब्याज दर का अंतर समझाएं।',
    ],
    student: [
      'एजुकेशन लोन में मोराटोरियम क्या होता है?',
      'एजुकेशन लोन की प्रक्रिया और ज़रूरी दस्तावेज़ क्या हैं?',
      'मेरी छात्र बचत प्रगति और मासिक सीमा जांचें।',
    ],
  },
};

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

function resolveSpeechLanguage(
  replyLangPref: 'auto' | 'en' | 'hi',
  reply: AssistantReply,
  uiLanguage: AppLanguage,
): 'en' | 'hi' {
  if (replyLangPref === 'hi' || replyLangPref === 'en') return replyLangPref;
  if (/[\u0900-\u097F]/.test(reply.answer) || /hindi|hinglish/i.test(reply.languageDetected)) {
    return 'hi';
  }
  if (/english/i.test(reply.languageDetected)) return 'en';
  return uiLanguage;
}

export const SaarthiAssistantPanel: React.FC<SaarthiAssistantPanelProps> = ({
  language,
  persona,
  verifiedMetrics,
  consentVoiceAndDocs,
  onLogQuery,
}) => {
  const isHi = language === 'hi';
  const copy = UI_COPY[language];
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [listening, setListening] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceReplyLang, setVoiceReplyLang] = useState<'auto' | 'en' | 'hi'>('auto');
  const [speaking, setSpeaking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [reply, setReply] = useState<AssistantReply | null>(null);
  const [lastQuery, setLastQuery] = useState<string | null>(null);
  const [attachedFile, setAttachedFile] = useState<AttachedDocument | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const cacheRef = useRef<Map<string, AssistantReply>>(new Map());
  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const discardRecordingRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  const cleanupRecording = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
    setListening(false);
    setRecordSeconds(0);
  };

  useEffect(() => {
    return () => {
      cleanupRecording();
      stopSaarthiVoice();
    };
  }, []);

  useEffect(() => {
    return () => {
      if (attachedFile?.previewUrl) {
        URL.revokeObjectURL(attachedFile.previewUrl);
      }
    };
  }, [attachedFile]);

  useEffect(() => {
    setErrorMsg(null);
  }, [persona]);

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const clearAttachment = () => {
    if (attachedFile?.previewUrl) {
      URL.revokeObjectURL(attachedFile.previewUrl);
    }
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSelectFile = async (file: File | undefined) => {
    if (!file) return;
    if (!consentVoiceAndDocs) {
      setErrorMsg(
        isHi
          ? 'दस्तावेज़ और वॉयस प्रोसेसिंग की अनुमति आपकी DPDP सहमति सेटिंग्स में बंद है।'
          : 'Document & voice processing consent is disabled in your DPDP Consent settings.',
      );
      return;
    }

    const lower = file.name.toLowerCase();
    const mime = (file.type || '').toLowerCase();
    let kind: 'pdf' | 'ppt' | 'png' | null = null;
    let normalizedMime = mime;

    if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
      kind = 'pdf';
      normalizedMime = 'application/pdf';
    } else if (
      lower.endsWith('.pptx') ||
      lower.endsWith('.ppt') ||
      mime.includes('presentation') ||
      mime.includes('powerpoint')
    ) {
      kind = 'ppt';
      normalizedMime = lower.endsWith('.ppt')
        ? 'application/vnd.ms-powerpoint'
        : 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    } else if (mime === 'image/png' || lower.endsWith('.png')) {
      kind = 'png';
      normalizedMime = 'image/png';
    }

    if (!kind) {
      setErrorMsg(
        isHi
          ? 'कृपया केवल PDF, PPT/PPTX, या PNG फ़ाइल अपलोड करें।'
          : 'Unsupported file type. Please upload a PDF, PPT/PPTX, or PNG file.',
      );
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg(
        isHi
          ? 'फ़ाइल का आकार 10 MB से अधिक नहीं होना चाहिए।'
          : 'File size must be under 10 MB.',
      );
      return;
    }

    try {
      const dataBase64 = await blobToBase64(file);
      const previewUrl = kind === 'png' ? URL.createObjectURL(file) : undefined;
      if (attachedFile?.previewUrl) {
        URL.revokeObjectURL(attachedFile.previewUrl);
      }
      setAttachedFile({
        fileName: file.name,
        mimeType: normalizedMime,
        sizeBytes: file.size,
        dataBase64,
        kind,
        previewUrl,
      });
      setErrorMsg(null);
    } catch {
      setErrorMsg(isHi ? 'फ़ाइल पढ़ने में त्रुटि हुई।' : 'Could not read the selected file.');
    }
  };

  const triggerSpeak = (text: string, lang: 'en' | 'hi') => {
    void speakSaarthiText({
      text,
      language: lang,
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  const askAssistant = async (
    queryText: string,
    options?: { skipCache?: boolean; forceSpeak?: boolean; replyLangOverride?: 'auto' | 'en' | 'hi' },
  ) => {
    const trimmed = queryText.trim();
    const activeAttachment = attachedFile;
    if (!trimmed && !activeAttachment) return;

    const effectiveText =
      trimmed ||
      (isHi
        ? 'इस अपलोड की गई फ़ाइल का विश्लेषण करें और मुख्य बिंदु समझाएं।'
        : 'Analyze this uploaded file and explain the key points clearly.');

    setLastQuery(effectiveText);

    const activeReplyPref = options?.replyLangOverride ?? voiceReplyLang;
    const shouldSpeak = options?.forceSpeak ?? autoSpeak;
    const attachmentKey = activeAttachment
      ? `${activeAttachment.fileName}:${activeAttachment.sizeBytes}:${activeAttachment.dataBase64.slice(0, 32)}`
      : 'nofile';
    const cacheKey = `${persona}:${language}:${activeReplyPref}:${effectiveText.toLowerCase()}:${attachmentKey}:${JSON.stringify(verifiedMetrics)}`;

    if (!options?.skipCache && cacheRef.current.has(cacheKey)) {
      const cached = cacheRef.current.get(cacheKey)!;
      setErrorMsg(null);
      setReply(cached);
      if (shouldSpeak) {
        triggerSpeak(cached.answer, resolveSpeechLanguage(activeReplyPref, cached, language));
      }
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          question: effectiveText,
          language,
          replyLanguage: activeReplyPref,
          persona,
          verifiedMetrics,
          ...(activeAttachment
            ? {
                attachment: {
                  fileName: activeAttachment.fileName,
                  mimeType: activeAttachment.mimeType,
                  dataBase64: activeAttachment.dataBase64,
                },
              }
            : {}),
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          if (!res.ok) {
            throw new Error(rawText.slice(0, 180) || 'Assistant service returned an error.');
          }
          throw new Error('Unexpected response format from assistant service.');
        }
      }
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' && data.error.trim()
            ? data.error
            : 'Assistant service returned an error.',
        );
      }
      const typedReply: AssistantReply = {
        answer:
          typeof data.answer === 'string' && data.answer.trim()
            ? data.answer.trim()
            : isHi
              ? 'माफ़ कीजिए, इस प्रश्न का उत्तर स्पष्ट रूप से तैयार नहीं हो सका। कृपया पुनः प्रयास करें।'
              : 'Sorry, a clear response could not be generated. Please retry.',
        languageDetected:
          typeof data.languageDetected === 'string' && data.languageDetected.trim()
            ? data.languageDetected.trim()
            : isHi
              ? 'Hindi'
              : 'English',
        evidenceUsed: Array.isArray(data.evidenceUsed)
          ? data.evidenceUsed.map((item) => String(item ?? '').trim()).filter(Boolean)
          : [],
        suggestions: Array.isArray(data.suggestions)
          ? data.suggestions.map((item) => String(item ?? '').trim()).filter(Boolean)
          : [],
      };
      cacheRef.current.set(cacheKey, typedReply);
      setReply(typedReply);
      if (shouldSpeak) {
        triggerSpeak(typedReply.answer, resolveSpeechLanguage(activeReplyPref, typedReply, language));
      }
      await onLogQuery(
        activeAttachment ? `${effectiveText} [File: ${activeAttachment.fileName}]` : effectiveText,
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach Saarthi Assistant.');
    } finally {
      if (abortRef.current === controller) {
        setLoading(false);
      }
    }
  };

  const transcribeAndAsk = async (audioBlob: Blob) => {
    setTranscribing(true);
    setErrorMsg(null);
    try {
      const audioBase64 = await blobToBase64(audioBlob);
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: audioBlob.type || 'audio/webm',
          languageHint: voiceReplyLang,
        }),
      });
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Record<string, unknown>;
        } catch {
          throw new Error('Could not parse voice transcription response.');
        }
      }
      if (!res.ok) {
        throw new Error(
          typeof data.error === 'string' && data.error.trim()
            ? data.error
            : 'Could not transcribe voice recording.',
        );
      }
      const transcript = String(data.transcript ?? '').trim();
      if (!transcript) {
        throw new Error('Could not hear speech clearly. Please try again.');
      }
      setQuestion(transcript);
      const langOverride =
        voiceReplyLang === 'auto'
          ? data.detectedLanguage === 'hi'
            ? 'hi'
            : 'en'
          : voiceReplyLang;
      await askAssistant(transcript, { forceSpeak: true, replyLangOverride: langOverride });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Voice transcription failed.');
    } finally {
      setTranscribing(false);
    }
  };

  const startBrowserSpeechFallback = () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorMsg('Microphone recording is unavailable in this browser. Please type your query in Hindi or English.');
      return;
    }
    try {
      const recognition = new SpeechRec();
      recognition.lang = voiceReplyLang === 'hi' || (voiceReplyLang === 'auto' && language === 'hi') ? 'hi-IN' : 'en-IN';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      setListening(true);
      setErrorMsg(null);
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setQuestion(transcript);
          void askAssistant(transcript, { forceSpeak: true });
        }
      };
      recognition.onerror = (ev) => {
        setErrorMsg(`Voice capture issue: ${ev.error}`);
        setListening(false);
      };
      recognition.onend = () => setListening(false);
      recognition.start();
    } catch {
      setListening(false);
      setErrorMsg('Could not start microphone capture.');
    }
  };

  const handleStartVoice = async () => {
    if (!consentVoiceAndDocs) {
      setErrorMsg('Voice processing consent is disabled in your DPDP Consent settings.');
      return;
    }

    stopSaarthiVoice();
    setSpeaking(false);

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      startBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
          ? 'audio/webm'
          : '';
      const recorder = preferredMime ? new MediaRecorder(stream, { mimeType: preferredMime }) : new MediaRecorder(stream);
      mediaStreamRef.current = stream;
      mediaRecorderRef.current = recorder;
      chunksRef.current = [];
      discardRecordingRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const chunks = chunksRef.current;
        const mime = recorder.mimeType || 'audio/webm';
        const discarded = discardRecordingRef.current;
        cleanupRecording();
        if (!discarded && chunks.length > 0) {
          const blob = new Blob(chunks, { type: mime });
          void transcribeAndAsk(blob);
        }
      };

      recorder.start();
      setListening(true);
      setRecordSeconds(0);
      setErrorMsg(null);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev + 1 >= 25) {
            mediaRecorderRef.current?.stop();
            return 25;
          }
          return prev + 1;
        });
      }, 1000);
    } catch {
      cleanupRecording();
      startBrowserSpeechFallback();
    }
  };

  const handleStopAndSendVoice = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      discardRecordingRef.current = false;
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecording();
    }
  };

  const handleCancelVoice = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      discardRecordingRef.current = true;
      mediaRecorderRef.current.stop();
    } else {
      cleanupRecording();
    }
  };

  const resolvedReplyLang = reply ? resolveSpeechLanguage(voiceReplyLang, reply, language) : language;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100 mb-5">
        <div>
          <h2 className="font-display text-lg font-bold text-[#002970]">
            {isHi ? 'सारथी AI वॉयस एवं चैट सहायक' : 'Saarthi Two-Way Voice & Chat Assistant'}
          </h2>
          <p className="text-xs text-slate-500">
            {isHi
              ? 'हिन्दी या अंग्रेज़ी में बोलें, टाइप करें या बेहतर समझ के लिए PDF / PPT / PNG फ़ाइल अपलोड करें।'
              : 'Speak, type in Hindi/English, or upload a PDF, PPT, or PNG file for deeper analysis and voice feedback.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Voice Language Preference */}
          <div
            className="inline-flex items-center p-1 bg-slate-100 border border-slate-200 rounded-lg"
            title={isHi ? 'बोलकर उत्तर देने की भाषा' : 'Spoken answer language'}
          >
            {(
              [
                { id: 'auto', label: isHi ? 'ऑटो' : 'Auto' },
                { id: 'en', label: 'EN' },
                { id: 'hi', label: 'हिन्दी' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setVoiceReplyLang(opt.id)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  voiceReplyLang === opt.id ? 'bg-white text-[#002970] shadow-xs' : 'text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Auto-Speak Toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) {
                stopSaarthiVoice();
                setSpeaking(false);
              }
            }}
            className={`px-3 py-2 text-xs ${autoSpeak ? 'btn-paytm-ghost' : 'btn-paytm-outline'}`}
            title={isHi ? 'AI उत्तर स्वतः बोलकर सुनाएं' : 'Automatically speak AI replies aloud'}
          >
            {autoSpeak ? <Volume2 className="w-3.5 h-3.5 text-[#00BAF2]" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>
              {autoSpeak
                ? isHi
                  ? 'आवाज़ जवाब: चालू'
                  : 'Voice Reply: On'
                : isHi
                  ? 'आवाज़ जवाब: बंद'
                  : 'Voice Reply: Off'}
            </span>
          </button>

          {speaking && (
            <button
              type="button"
              onClick={() => {
                stopSaarthiVoice();
                setSpeaking(false);
              }}
              className="btn-paytm-outline px-3 py-2 text-xs text-[#DC2626] border-red-200 hover:border-red-300"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>{isHi ? 'आवाज़ रोकें' : 'Stop Audio'}</span>
            </button>
          )}

          {!listening ? (
            <button
              type="button"
              disabled={transcribing || loading}
              onClick={() => void handleStartVoice()}
              className="btn-paytm-navy px-3.5 py-2 text-xs"
            >
              <Mic className="w-3.5 h-3.5 text-[#00BAF2]" />
              <span>
                {transcribing
                  ? isHi
                    ? 'आवाज़ समझ रहा है...'
                    : 'Transcribing...'
                  : isHi
                    ? 'बोलकर पूछें'
                    : 'Speak to AI'}
              </span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleStopAndSendVoice}
                className="btn-paytm-cyan px-3.5 py-2 text-xs"
              >
                <Mic className="w-3.5 h-3.5" />
                <span className="font-mono tabular-nums">
                  {isHi ? 'आवाज़ भेजें' : 'Send Voice'} (0:{String(recordSeconds).padStart(2, '0')})
                </span>
              </button>
              <button
                type="button"
                onClick={handleCancelVoice}
                className="btn-paytm-outline px-2.5 py-2 text-xs text-[#DC2626]"
                aria-label={isHi ? 'रिकॉर्डिंग रद्द करें' : 'Cancel recording'}
              >
                <MicOff className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Starter Chips */}
      <div className="flex flex-wrap gap-2 mb-4">
        {PERSONA_CHIPS[language][persona].map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => {
              setQuestion(chip);
              void askAssistant(chip);
            }}
            className="btn-paytm-outline px-3 py-1.5 text-xs text-left rounded-lg"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input Form + PDF / PPT / PNG Upload */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askAssistant(question);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingFile(true);
        }}
        onDragLeave={() => setIsDraggingFile(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingFile(false);
          const dropped = e.dataTransfer.files?.[0];
          void handleSelectFile(dropped);
        }}
        className={`space-y-3 mb-5 rounded-xl transition-colors ${
          isDraggingFile ? 'bg-[#EEF6FC] ring-2 ring-[#00BAF2] p-2 -m-2' : ''
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.ppt,.pptx,.png,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,image/png"
          onChange={(e) => void handleSelectFile(e.target.files?.[0])}
          className="hidden"
        />

        {attachedFile && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 bg-[#F5F9FC] border border-[#00BAF2]/40 rounded-xl">
            <div className="flex items-center gap-3 min-w-0">
              {attachedFile.kind === 'png' && attachedFile.previewUrl ? (
                <img
                  src={attachedFile.previewUrl}
                  alt={attachedFile.fileName}
                  className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[#002970] text-[#00BAF2] flex items-center justify-center shrink-0">
                  {attachedFile.kind === 'pdf' ? (
                    <FileText className="w-5 h-5" />
                  ) : attachedFile.kind === 'ppt' ? (
                    <Presentation className="w-5 h-5" />
                  ) : (
                    <ImageIcon className="w-5 h-5" />
                  )}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#002970] truncate">{attachedFile.fileName}</div>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  {attachedFile.kind.toUpperCase()} · {formatFileSize(attachedFile.sizeBytes)} ·{' '}
                  {isHi ? 'AI विश्लेषण के लिए तैयार' : 'Ready for AI analysis'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={clearAttachment}
              className="p-1.5 text-slate-400 hover:text-[#DC2626] rounded-lg hover:bg-white transition-colors shrink-0"
              aria-label={isHi ? 'फ़ाइल हटाएं' : 'Remove file'}
              title={isHi ? 'फ़ाइल हटाएं' : 'Remove file'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={
              attachedFile
                ? isHi
                  ? 'इस फ़ाइल के बारे में पूछें (या सीधे भेजें पर क्लिक करें)...'
                  : 'Ask a question about this file (or click Ask Saarthi directly)...'
                : copy.voiceAskPlaceholder
            }
            className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#00BAF2]"
          />
          <button
            type="button"
            disabled={loading || transcribing}
            onClick={() => fileInputRef.current?.click()}
            title={isHi ? 'PDF, PPT/PPTX या PNG फ़ाइल अपलोड करें' : 'Upload PDF, PPT/PPTX, or PNG for better understanding'}
            className="btn-paytm-outline px-3.5 py-2.5 text-xs"
          >
            <FileUp className="w-4 h-4 text-[#00BAF2]" />
            <span>{isHi ? 'PDF / PPT / PNG' : 'Upload PDF / PPT / PNG'}</span>
          </button>
          <button
            type="submit"
            disabled={loading || transcribing || (!question.trim() && !attachedFile)}
            className="btn-paytm-cyan px-5 py-2.5 text-sm"
          >
            <Send className="w-4 h-4" />
            <span>{loading ? (isHi ? 'विश्लेषण जारी...' : 'Analyzing...') : copy.askButton}</span>
          </button>
        </div>
      </form>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] mb-4 flex items-center justify-between gap-3">
          <span>{errorMsg}</span>
          {lastQuery && (
            <button
              type="button"
              onClick={() => void askAssistant(lastQuery, { skipCache: true })}
              className="btn-paytm-outline px-3 py-1.5 text-xs shrink-0"
            >
              <RotateCw className="w-3 h-3" />
              <span>{isHi ? 'पुनः प्रयास' : 'Retry'}</span>
            </button>
          )}
        </div>
      )}

      {/* Grounded Response */}
      {reply && (
        <div className="bg-[#F5F9FC] border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-[#00BAF2] mb-1">
                {isHi ? 'पहचानी भाषा' : 'Detected'}: {reply.languageDetected} · {isHi ? 'आवाज़' : 'Voice'}:{' '}
                {resolvedReplyLang === 'hi' ? 'हिन्दी' : 'English'}
              </div>
              <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">{reply.answer}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (speaking) {
                  stopSaarthiVoice();
                  setSpeaking(false);
                } else {
                  triggerSpeak(reply.answer, resolvedReplyLang);
                }
              }}
              title={speaking ? (isHi ? 'बोलना रोकें' : 'Stop speaking') : isHi ? 'उत्तर सुनें' : 'Listen to response'}
              className="btn-paytm-outline px-3 py-2 text-xs shrink-0"
            >
              {speaking ? <Square className="w-3.5 h-3.5 text-[#DC2626] fill-current" /> : <Volume2 className="w-4 h-4 text-[#002970]" />}
              <span>{speaking ? (isHi ? 'रोकें' : 'Stop') : isHi ? 'सुनें' : 'Speak'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
            <div>
              <h4 className="text-xs font-bold text-[#002970] mb-2">
                {isHi ? 'मुख्य तथ्य, प्रक्रिया व सत्यापित डेटा' : 'Key Facts, Steps & Verified Data'}
              </h4>
              <ul className="space-y-1.5">
                {(Array.isArray(reply.evidenceUsed) ? reply.evidenceUsed : []).map((ev, idx) => (
                  <li key={`${idx}-${ev}`} className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                    <span>{ev}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-bold text-[#002970] mb-2">
                {isHi ? 'आवश्यक दस्तावेज़ व व्यावहारिक सुझाव' : 'Required Checklist & Suggestions'}
              </h4>
              <ul className="space-y-1.5">
                {(Array.isArray(reply.suggestions) ? reply.suggestions : []).map((sug, idx) => (
                  <li key={`${idx}-${sug}`} className="text-xs text-slate-600 leading-relaxed">
                    • {sug}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
