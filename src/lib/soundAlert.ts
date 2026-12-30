// Synthesized loud shopkeeper service/temple bell alert + Hindi/English voice announcement
let audioCtx: AudioContext | null = null;
let alarmIntervalId: number | null = null;
let speechTimeoutId: number | null = null;

export interface OrderBellAnnouncement {
  orderCode: string;
  customerName: string;
  totalAmount: number;
  language?: 'en' | 'hi';
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Unlock Web Audio playback on the first user gesture so live order bells play reliably
export function unlockOrderBellAudio(): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    // Ignore autoplay restriction errors
  }
}

export function playOrderBellChime(volume = 0.95): void {
  const ctx = ensureAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  // Crisp triple brass shop-bell strikes with bright overtones
  const strikeTimes = [0, 0.28, 0.62];
  const partials = [
    { freq: 1046.5, amp: 0.48, decay: 1.25 }, // C6 fundamental
    { freq: 2093.0, amp: 0.34, decay: 0.95 }, // C7 octave
    { freq: 2637.0, amp: 0.24, decay: 0.78 }, // E7 brightness
    { freq: 3136.0, amp: 0.16, decay: 0.62 }, // G7 shimmer
  ];

  strikeTimes.forEach((offset) => {
    partials.forEach(({ freq, amp, decay }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.linearRampToValueAtTime(amp * volume, now + offset + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + decay);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + decay + 0.06);
    });
  });

  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate([350, 120, 350, 120, 600]);
  }
}

export function speakOrderAnnouncement(info: OrderBellAnnouncement): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const isHindi = info.language !== 'en';
    const text = isHindi
      ? `आपका नया ऑर्डर आया है! ${info.customerName} का ${info.totalAmount} रुपये का ऑर्डर आया है। कृपया स्वीकार करें।`
      : `Aapka naya order aaya hai! New order from ${info.customerName} for rupees ${info.totalAmount}. Please accept now.`;

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.lang.toLowerCase() === 'en-in') ||
      voices[0];

    if (preferredVoice) {
      utterance.voice = preferredVoice;
      utterance.lang = preferredVoice.lang;
    } else {
      utterance.lang = isHindi ? 'hi-IN' : 'en-IN';
    }
    utterance.rate = 0.96;
    utterance.pitch = 1.05;
    utterance.volume = 1;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Graceful fallback if speech synthesis is unavailable
  }
}

export function playBellAndVoiceAlert(announcement: OrderBellAnnouncement): void {
  playOrderBellChime(0.95);
  if (speechTimeoutId !== null) {
    window.clearTimeout(speechTimeoutId);
  }
  speechTimeoutId = window.setTimeout(() => {
    speakOrderAnnouncement(announcement);
  }, 900);
}

export function startLoopingOrderBell(announcement?: OrderBellAnnouncement): void {
  stopLoopingOrderBell();

  if (announcement) {
    playBellAndVoiceAlert(announcement);
    alarmIntervalId = window.setInterval(() => {
      playBellAndVoiceAlert(announcement);
    }, 6800);
  } else {
    playOrderBellChime(0.9);
    alarmIntervalId = window.setInterval(() => {
      playOrderBellChime(0.9);
    }, 2800);
  }
}

export function stopLoopingOrderBell(): void {
  if (alarmIntervalId !== null) {
    window.clearInterval(alarmIntervalId);
    alarmIntervalId = null;
  }
  if (speechTimeoutId !== null) {
    window.clearTimeout(speechTimeoutId);
    speechTimeoutId = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancellation errors
    }
  }
}

export async function showLockScreenOrderNotification(params: {
  orderId: string;
  orderCode: string;
  customerName: string;
  itemsSummary: string;
  totalAmount: number;
}): Promise<void> {
  const title = `🔔 आपका नया ऑर्डर आया है! #${params.orderCode} — ₹${params.totalAmount}`;
  const body = `${params.customerName}: ${params.itemsSummary}`;

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.active) {
        reg.active.postMessage({
          type: 'APNA_NEW_ORDER_ALERT',
          orderId: params.orderId,
          title,
          body,
        });
        return;
      }
    }
    new Notification(title, {
      body,
      icon: '/icon.svg',
      tag: `apna-order-${params.orderId}`,
      requireInteraction: true,
    });
  } catch (err) {
    console.warn('Lock-screen notification failed:', err);
  }
}
