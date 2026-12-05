/** Start browser Bangla speech-to-text recognition when supported. */
export function startBanglaVoiceInput(
  onText: (transcript: string) => void,
  onDone: () => void,
  onError?: () => void,
): (() => void) | null {
  const w = window as unknown as {
    SpeechRecognition?: new () => any
    webkitSpeechRecognition?: new () => any
  }
  const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition
  if (!Rec) {
    onError?.()
    return null
  }
  try {
    const rec = new Rec()
    rec.lang = 'bn-BD'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => {
      const txt = e.results?.[0]?.[0]?.transcript?.trim()
      if (txt) onText(txt)
    }
    rec.onerror = () => {
      onError?.()
      onDone()
    }
    rec.onend = () => onDone()
    rec.start()
    return () => rec.stop()
  } catch {
    onError?.()
    onDone()
    return null
  }
}

export function supportsVoiceInput(): boolean {
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition)
}
