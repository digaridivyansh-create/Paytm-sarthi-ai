let activeAudioElement: HTMLAudioElement | null = null;
let activeStopCallback: (() => void) | null = null;

export function stopSaarthiVoice(): void {
  if (activeAudioElement) {
    activeAudioElement.pause();
    activeAudioElement.src = '';
    activeAudioElement = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeStopCallback) {
    activeStopCallback();
    activeStopCallback = null;
  }
}

export async function speakSaarthiText(options: {
  text: string;
  language: 'en' | 'hi';
  onStart?: () => void;
  onEnd?: () => void;
}): Promise<void> {
  const cleanText = options.text.trim();
  if (!cleanText) return;

  stopSaarthiVoice();
  options.onStart?.();

  let settled = false;
  const finish = () => {
    if (settled) return;
    settled = true;
    activeAudioElement = null;
    activeStopCallback = null;
    options.onEnd?.();
  };
  activeStopCallback = finish;

  const fallbackToBrowserSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      finish();
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = options.language === 'hi' ? 'hi-IN' : 'en-IN';
    utterance.rate = 1.0;
    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  };

  try {
    const res = await fetch('/api/ai/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: cleanText,
        language: options.language,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.audioBase64) {
      fallbackToBrowserSpeech();
      return;
    }

    const audio = new Audio(`data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`);
    activeAudioElement = audio;
    audio.onended = finish;
    audio.onerror = () => fallbackToBrowserSpeech();
    await audio.play();
  } catch {
    fallbackToBrowserSpeech();
  }
}
