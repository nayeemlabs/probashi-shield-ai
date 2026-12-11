// Hybrid Voice Input: tries native browser SpeechRecognition first, and automatically
// falls back to MediaRecorder + Cloudflare Edge Whisper (/api/ai/stt-public) whenever
// browser SpeechRecognition is unavailable or fails.

const API_URL = import.meta.env.VITE_API_URL ?? 'https://probashi-api.probashishield.workers.dev'

export function supportsEdgeAudioRecording(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined'
}

export function supportsVoiceInput(): boolean {
  if (typeof window === 'undefined') return false
  const w = window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }
  return Boolean(w.SpeechRecognition ?? w.webkitSpeechRecognition) || supportsEdgeAudioRecording()
}

export async function recordAudioClip(durationMs = 5000): Promise<Blob> {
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

async function runWhisperFallback(
  onText: (transcript: string) => void,
  onDone: () => void,
  onError?: () => void,
) {
  if (!supportsEdgeAudioRecording()) {
    onError?.()
    onDone()
    return
  }
  try {
    const blob = await recordAudioClip(4800)
    const res = await fetch(`${API_URL}/api/ai/stt-public`, {
      method: 'POST',
      headers: { 'content-type': blob.type || 'audio/webm' },
      body: blob,
    })
    if (res.ok) {
      const data = (await res.json()) as { text?: string }
      if (data.text?.trim()) onText(data.text.trim())
      else onError?.()
    } else {
      onError?.()
    }
  } catch {
    onError?.()
  } finally {
    onDone()
  }
}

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
    void runWhisperFallback(onText, onDone, onError)
    return null
  }
  try {
    let gotResult = false
    let fellBack = false
    const rec = new Rec()
    rec.lang = 'bn-BD'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onresult = (e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => {
      const txt = e.results?.[0]?.[0]?.transcript?.trim()
      if (txt) {
        gotResult = true
        onText(txt)
      }
    }
    rec.onerror = (ev: { error?: string }) => {
      if (ev?.error === 'not-allowed' || ev?.error === 'aborted') {
        onError?.()
        onDone()
        return
      }
      fellBack = true
      void runWhisperFallback(onText, onDone, onError)
    }
    rec.onend = () => {
      if (!fellBack) {
        if (!gotResult) {
          // Completed cleanly
        }
        onDone()
      }
    }
    rec.start()
    return () => {
      try { rec.stop() } catch { /* ignore */ }
    }
  } catch {
    void runWhisperFallback(onText, onDone, onError)
    return null
  }
}
