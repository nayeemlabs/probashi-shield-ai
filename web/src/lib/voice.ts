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

export function supportsEdgeAudioRecording(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined'
}

/** Record short audio clip from microphone for Edge Whisper transcription (works even when Web Speech API is absent). */
export async function recordAudioClip(durationMs = 6000): Promise<Blob> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
  const recorder = new MediaRecorder(stream)
  const chunks: BlobPart[] = []
  return new Promise<Blob>((resolve, reject) => {
    const timer = setTimeout(() => {
      if (recorder.state === 'recording') recorder.stop()
    }, durationMs)
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data)
    }
    recorder.onerror = () => {
      clearTimeout(timer)
      stream.getTracks().forEach((t) => t.stop())
      reject(new Error('audio_record_failed'))
    }
    recorder.onstop = () => {
      clearTimeout(timer)
      stream.getTracks().forEach((t) => t.stop())
      resolve(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
    }
    recorder.start()
  })
}
