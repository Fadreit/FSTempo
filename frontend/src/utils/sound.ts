import { SoundPreset } from '../types'

let sharedCtx: AudioContext | null = null

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!Ctx) return null
  if (!sharedCtx) sharedCtx = new Ctx()
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {})
  }
  return sharedCtx
}

export function playFocusChime(preset: SoundPreset, volume = 70): void {
  if (preset === 'mute' || volume <= 0) return
  const ctx = getAudioContext()
  if (!ctx) return

  const scale = Math.max(0.05, Math.min(1.4, volume / 70))
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.connect(gain)
  gain.connect(ctx.destination)

  if (preset === 'crisp') {
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, now)
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.14)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.14 * scale, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55)
    osc.start(now)
    osc.stop(now + 0.58)
  } else if (preset === 'soft') {
    osc.type = 'triangle'
    osc.frequency.setValueAtTime(523.25, now)
    osc.frequency.exponentialRampToValueAtTime(659.25, now + 0.25)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.12 * scale, now + 0.06)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75)
    osc.start(now)
    osc.stop(now + 0.78)
  } else if (preset === 'wood') {
    osc.type = 'sine'
    osc.frequency.setValueAtTime(420, now)
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.08)
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.exponentialRampToValueAtTime(0.18 * scale, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18)
    osc.start(now)
    osc.stop(now + 0.2)
  }
}
