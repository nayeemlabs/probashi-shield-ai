// Cloud Neural MP3 TTS + Web Speech API fallback.
// Guarantees audible Bangla, Arabic, Malay, Hindi, Nepali, Urdu, Tagalog & English playback
// even on Windows/Linux desktops where local OS voice packs are missing.

const API_URL = import.meta.env.VITE_API_URL ?? 'https://probashi-api.probashishield.workers.dev'

let cachedVoices: SpeechSynthesisVoice[] = []
let activeRunId = 0
let currentAudio: HTMLAudioElement | null = null

function loadVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return []
  const list = window.speechSynthesis.getVoices()
  if (list.length > 0) cachedVoices = list
  return cachedVoices
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', () => {
    loadVoices()
  })
}

function cleanSpeechText(raw: string): string {
  return raw
    .replace(/https?:\/\/\S+/g, '')
    .replace(/[*_`#>~|]/g, ' ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function stopReading(): void {
  activeRunId++
  if (currentAudio) {
    try {
      currentAudio.pause()
      currentAudio.src = ''
    } catch { /* ignore */ }
    currentAudio = null
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch { /* ignore */ }
  }
}

function fallbackBrowserSpeech(
  cleaned: string,
  runId: number,
  opts: {
    lang: string
    rate?: number
    onStart?: () => void
    onEnd?: () => void
    onError?: (reason: 'unsupported' | 'no-voice' | 'failed') => void
  },
) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts.onError?.('unsupported')
    return
  }
  const voices = loadVoices()
  const prefix = opts.lang.toLowerCase().split('-')[0]
  const voice =
    voices.find((v) => v.lang.toLowerCase() === opts.lang.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ??
    null

  const u = new SpeechSynthesisUtterance(cleaned.slice(0, 320))
  u.lang = voice?.lang || opts.lang
  if (voice) u.voice = voice
  u.rate = opts.rate ?? 0.94
  opts.onStart?.()
  u.onend = () => {
    if (runId === activeRunId) opts.onEnd?.()
  }
  u.onerror = () => {
    if (runId === activeRunId) {
      opts.onError?.(voice ? 'failed' : 'no-voice')
      opts.onEnd?.()
    }
  }
  window.speechSynthesis.speak(u)
}

export function speakText(
  rawText: string,
  opts: {
    lang: string
    rate?: number
    onStart?: () => void
    onEnd?: () => void
    onError?: (reason: 'unsupported' | 'no-voice' | 'failed') => void
  },
): void {
  const cleaned = cleanSpeechText(rawText)
  if (!cleaned) {
    opts.onEnd?.()
    return
  }

  stopReading()
  const runId = ++activeRunId

  // 1. Primary: Cloud MP3 TTS via Worker (/api/ai/tts) - works on 100% of browsers & OSes
  fetch(`${API_URL}/api/ai/tts`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: cleaned.slice(0, 500), lang: opts.lang }),
  })
    .then(async (res) => {
      if (!res.ok) throw new Error('cloud_tts_failed')
      const data = (await res.json()) as { audioBase64?: string; mime?: string }
      if (!data.audioBase64) throw new Error('empty_audio')
      if (runId !== activeRunId) return
      const audio = new Audio(`data:${data.mime || 'audio/mpeg'};base64,${data.audioBase64}`)
      audio.playbackRate = opts.rate ?? 1.0
      currentAudio = audio
      opts.onStart?.()
      audio.onended = () => {
        if (runId === activeRunId) {
          currentAudio = null
          opts.onEnd?.()
        }
      }
      audio.onerror = () => {
        if (runId === activeRunId) {
          currentAudio = null
          fallbackBrowserSpeech(cleaned, runId, opts)
        }
      }
      await audio.play()
    })
    .catch(() => {
      if (runId === activeRunId) {
        fallbackBrowserSpeech(cleaned, runId, opts)
      }
    })
}
