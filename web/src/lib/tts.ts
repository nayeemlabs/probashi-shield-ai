// Robust Web Speech API helper: handles async voice loading, bn-BD/bn-IN & ar-* matching,
// Chrome's cancel()-then-speak() race, markdown/emoji cleanup, and 15-second chunking limit.

let cachedVoices: SpeechSynthesisVoice[] = []
let activeRunId = 0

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

function splitIntoChunks(text: string, maxLen = 175): string[] {
  if (text.length <= maxLen) return [text]
  const sentences = text.split(/(?<=[।.!?؟\n])\s+/)
  const chunks: string[] = []
  let cur = ''
  for (const s of sentences) {
    if (!s) continue
    if ((cur + ' ' + s).trim().length <= maxLen) {
      cur = (cur + ' ' + s).trim()
    } else {
      if (cur) chunks.push(cur)
      if (s.length <= maxLen) {
        cur = s
      } else {
        for (let i = 0; i < s.length; i += maxLen) {
          chunks.push(s.slice(i, i + maxLen))
        }
        cur = ''
      }
    }
  }
  if (cur) chunks.push(cur)
  return chunks
}

function pickBestVoice(langCode: string): { voice: SpeechSynthesisVoice | null; exactMatch: boolean } {
  const voices = loadVoices()
  if (voices.length === 0) return { voice: null, exactMatch: false }
  const target = langCode.toLowerCase()
  const prefix = target.split('-')[0]

  const exact = voices.find((v) => v.lang.toLowerCase() === target)
  if (exact) return { voice: exact, exactMatch: true }

  // For Bengali, bn-IN often exists on Chrome/Windows when bn-BD is absent
  const prefixMatch =
    voices.find((v) => v.lang.toLowerCase().startsWith(prefix) && /google|microsoft|natural/i.test(v.name))
    ?? voices.find((v) => v.lang.toLowerCase().startsWith(prefix))
  if (prefixMatch) return { voice: prefixMatch, exactMatch: true }

  return { voice: null, exactMatch: false }
}

export function stopReading(): void {
  activeRunId++
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel()
    } catch { /* ignore */ }
  }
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
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    opts.onError?.('unsupported')
    return
  }

  const cleaned = cleanSpeechText(rawText)
  if (!cleaned) {
    opts.onEnd?.()
    return
  }

  const runId = ++activeRunId
  try {
    window.speechSynthesis.cancel()
  } catch { /* ignore */ }

  // Small delay prevents Chrome/Edge from dropping the utterance right after cancel()
  setTimeout(() => {
    if (runId !== activeRunId) return
    const { voice, exactMatch } = pickBestVoice(opts.lang)
    if (!exactMatch && loadVoices().length > 0 && (opts.lang.startsWith('bn') || opts.lang.startsWith('ar'))) {
      // Still attempt speaking with lang hint so Android/iOS OS TTS can handle it,
      // while notifying caller if no native voice pack was detected.
      opts.onError?.('no-voice')
    }

    const chunks = splitIntoChunks(cleaned)
    let idx = 0
    opts.onStart?.()

    const speakNext = () => {
      if (runId !== activeRunId) return
      if (idx >= chunks.length) {
        opts.onEnd?.()
        return
      }
      const u = new SpeechSynthesisUtterance(chunks[idx++])
      u.lang = voice?.lang || opts.lang
      if (voice) u.voice = voice
      u.rate = opts.rate ?? 0.94
      u.onend = () => {
        if (runId === activeRunId) speakNext()
      }
      u.onerror = () => {
        if (runId === activeRunId) {
          opts.onError?.('failed')
          opts.onEnd?.()
        }
      }
      window.speechSynthesis.speak(u)
    }

    speakNext()
  }, 45)
}
