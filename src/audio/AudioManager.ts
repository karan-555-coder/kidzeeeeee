import { Capacitor } from '@capacitor/core'
import { QueueStrategy, TextToSpeech } from '@capacitor-community/text-to-speech'

export type BandSound = 'boom' | 'clap' | 'shake'
export type SoundEffect = 'tap' | 'collect' | 'hit' | 'correct' | 'wrong' | 'success' | 'fail' | 'move' | 'drop' | 'rotate' | 'clear' | 'storm' | 'boost'

interface ToneStep {
  frequency: number
  duration: number
  delay?: number
  type?: OscillatorType
  gain?: number
}

// Background music: a bouncy dhol-pop loop (112 BPM, eighth-note steps).
// 64 steps = 8 bars, chords C – G – Am – F, played twice with two melodies.
const MUSIC_STEP_SECONDS = 60 / 112 / 2
const MUSIC_LOOKAHEAD_SECONDS = 0.6
const MUSIC_SCHEDULER_INTERVAL = 120
const MUSIC_MASTER_GAIN = 0.3
const MUSIC_LOOP_STEPS = 64
const NOTE = { C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196, A3: 220, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88, C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880 } as const
// Chord per bar (bass root + triad).
const MUSIC_CHORDS = [
  { bass: NOTE.C3 / 2, triad: [NOTE.C4, NOTE.E4, NOTE.G4] },
  { bass: NOTE.G3 / 2, triad: [NOTE.B3, NOTE.D4, NOTE.G4] },
  { bass: NOTE.A3 / 2, triad: [NOTE.C4, NOTE.E4, NOTE.A4] },
  { bass: NOTE.F3 / 2, triad: [NOTE.C4, NOTE.F4, NOTE.A4] },
] as const
// Two catchy pentatonic hooks, 32 steps each (null = rest).
const _ = null
const MUSIC_MELODY_A = [
  NOTE.E5, _, NOTE.G5, NOTE.E5, NOTE.D5, _, NOTE.C5, _,
  NOTE.D5, _, NOTE.D5, NOTE.E5, NOTE.G5, _, _, _,
  NOTE.A5, _, NOTE.G5, NOTE.E5, NOTE.D5, _, NOTE.E5, _,
  NOTE.C5, _, NOTE.D5, NOTE.C5, NOTE.A4, _, _, _,
]
const MUSIC_MELODY_B = [
  NOTE.C5, NOTE.C5, NOTE.D5, _, NOTE.E5, _, NOTE.G5, _,
  NOTE.G5, NOTE.A5, NOTE.G5, _, NOTE.E5, _, NOTE.D5, _,
  NOTE.E5, NOTE.E5, NOTE.G5, _, NOTE.A5, _, NOTE.G5, NOTE.E5,
  NOTE.D5, _, NOTE.C5, _, NOTE.C5, _, _, _,
]
// Dhol pattern inside one bar (8 steps): low "dha" and high "ta".
const DHOL_LOW = [0, 3, 6]
const DHOL_HIGH = [2, 5, 7]

const EFFECTS: Record<SoundEffect, ToneStep[]> = {
  tap: [{ frequency: 520, duration: 0.045, type: 'sine', gain: 0.12 }],
  collect: [
    { frequency: 660, duration: 0.07, type: 'sine', gain: 0.16 },
    { frequency: 990, duration: 0.1, delay: 0.06, type: 'sine', gain: 0.14 },
  ],
  hit: [{ frequency: 150, duration: 0.08, type: 'square', gain: 0.1 }],
  correct: [
    { frequency: 523, duration: 0.09, type: 'sine', gain: 0.14 },
    { frequency: 784, duration: 0.14, delay: 0.08, type: 'sine', gain: 0.14 },
  ],
  wrong: [
    { frequency: 260, duration: 0.1, type: 'triangle', gain: 0.12 },
    { frequency: 196, duration: 0.14, delay: 0.09, type: 'triangle', gain: 0.1 },
  ],
  success: [
    { frequency: 523, duration: 0.1, type: 'sine', gain: 0.14 },
    { frequency: 659, duration: 0.1, delay: 0.09, type: 'sine', gain: 0.14 },
    { frequency: 784, duration: 0.18, delay: 0.18, type: 'sine', gain: 0.16 },
  ],
  fail: [
    { frequency: 294, duration: 0.12, type: 'triangle', gain: 0.11 },
    { frequency: 220, duration: 0.2, delay: 0.1, type: 'triangle', gain: 0.1 },
  ],
  move: [{ frequency: 330, duration: 0.035, type: 'square', gain: 0.05 }],
  drop: [{ frequency: 110, duration: 0.07, type: 'triangle', gain: 0.09 }],
  rotate: [
    { frequency: 440, duration: 0.055, type: 'triangle', gain: 0.09 },
    { frequency: 660, duration: 0.07, delay: 0.045, type: 'sine', gain: 0.08 },
  ],
  clear: [
    { frequency: 523, duration: 0.08, type: 'sine', gain: 0.16 },
    { frequency: 659, duration: 0.08, delay: 0.06, type: 'sine', gain: 0.16 },
    { frequency: 784, duration: 0.08, delay: 0.12, type: 'sine', gain: 0.16 },
    { frequency: 1047, duration: 0.16, delay: 0.18, type: 'sine', gain: 0.18 },
  ],
  storm: [
    { frequency: 130, duration: 0.16, type: 'sawtooth', gain: 0.1 },
    { frequency: 260, duration: 0.16, delay: 0.08, type: 'square', gain: 0.1 },
    { frequency: 520, duration: 0.2, delay: 0.16, type: 'sine', gain: 0.13 },
  ],
  boost: [
    { frequency: 180, duration: 0.1, type: 'sawtooth', gain: 0.08 },
    { frequency: 420, duration: 0.18, delay: 0.07, type: 'sawtooth', gain: 0.1 },
  ],
}

export class AudioManager {
  private synth: SpeechSynthesis | undefined
  private audioContext: AudioContext | undefined
  private activeOscillators = new Set<OscillatorNode>()
  private activeMusicVoices = new Map<AudioScheduledSourceNode, GainNode>()
  private noiseBuffer: AudioBuffer | undefined
  private musicGain: GainNode | undefined
  private musicTimer: number | undefined
  private musicDesired = false
  private musicHeld = false
  private musicStep = 0
  private nextMusicStepAt = 0
  private audioTransition = Promise.resolve()
  private audioLifecycleRevision = 0
  private audioSuspended = false
  private speaking = false
  private muted = true
  private volume = 1
  private speechRequest = 0
  private nativeSpeechSupported: boolean | undefined

  constructor() {
    if (typeof window !== 'undefined') this.synth = window.speechSynthesis
  }

  setMuted(muted: boolean) {
    this.muted = muted
    if (muted) {
      this.stop()
      this.pauseBackgroundMusic()
    } else if (this.musicDesired) {
      void this.startBackgroundMusic()
    }
  }

  setVolume(volume: number) {
    this.volume = Math.min(1, Math.max(0, volume))
    this.updateMusicGain()
    if (this.volume <= 0) this.pauseBackgroundMusic()
    else if (this.musicDesired && !this.muted && this.musicTimer === undefined) void this.startBackgroundMusic()
  }

  async unlock() {
    if (typeof window === 'undefined') return false

    const AudioContextConstructor = window.AudioContext
      ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioContextConstructor) return false

    this.audioContext ??= new AudioContextConstructor()
    if (this.audioContext.state === 'suspended') await this.audioContext.resume()
    return this.audioContext.state === 'running'
  }

  async isSpeechAvailable(language = 'en-US') {
    if (Capacitor.isNativePlatform()) {
      if (this.nativeSpeechSupported) return true
      try {
        const result = await TextToSpeech.isLanguageSupported({ lang: language })
        if (result.supported) this.nativeSpeechSupported = true
        return result.supported
      } catch (error) {
        console.warn('Native text-to-speech is unavailable.', error)
      }
    }

    return Boolean(this.synth && typeof SpeechSynthesisUtterance !== 'undefined')
  }

  async startBackgroundMusic() {
    this.musicDesired = true
    if (this.muted || this.volume <= 0 || this.audioSuspended || this.musicHeld || this.musicTimer !== undefined) return false

    try {
      await this.audioTransition
      if (this.muted || this.volume <= 0 || this.audioSuspended || this.musicHeld || !this.musicDesired || this.musicTimer !== undefined) {
        return this.musicTimer !== undefined
      }
      const lifecycleRevision = this.audioLifecycleRevision
      const unlocked = await this.unlock()
      if (lifecycleRevision !== this.audioLifecycleRevision || this.audioSuspended) {
        if (this.audioSuspended && this.audioContext?.state === 'running') await this.audioContext.suspend()
        return false
      }
      if (!unlocked || this.muted || this.musicHeld || !this.musicDesired || !this.audioContext) return false
      if (this.musicTimer !== undefined) return true

      this.ensureMusicGain()
      this.musicStep = 0
      this.nextMusicStepAt = this.audioContext.currentTime + 0.05
      this.scheduleBackgroundMusic()
      this.musicTimer = window.setInterval(() => this.scheduleBackgroundMusic(), MUSIC_SCHEDULER_INTERVAL)
      return true
    } catch (error) {
      console.warn('Background music is waiting for user activation.', error)
      return false
    }
  }

  pauseBackgroundMusic() {
    if (this.musicTimer !== undefined) window.clearInterval(this.musicTimer)
    this.musicTimer = undefined
    this.activeMusicVoices.forEach((gain, oscillator) => {
      try {
        oscillator.stop()
      } catch {
        // The oscillator may already have ended.
      }
      oscillator.disconnect()
      gain.disconnect()
    })
    this.activeMusicVoices.clear()
  }

  /** Keeps the background loop silent while a scene plays its own music. */
  holdBackgroundMusic(held: boolean) {
    this.musicHeld = held
    if (held) this.pauseBackgroundMusic()
    else if (this.musicDesired) void this.startBackgroundMusic()
  }

  /** Plays one musical note. */
  playNote(frequency: number, duration = 0.3, type: OscillatorType = 'triangle', gain = 0.16) {
    void this.playLive((startTime) => this.playTone({ frequency, duration, type, gain }, startTime))
  }

  playBandSound(sound: BandSound) {
    void this.playLive((startTime) => {
      this.ensureMusicGain()
      if (sound === 'boom') this.playDholBoom(startTime)
      else if (sound === 'clap') this.playMusicNoise(startTime, 0.12, 0.5, 1800)
      else this.playMusicNoise(startTime, 0.06, 0.4, 7000)
    })
  }

  private async playLive(play: (startTime: number) => void) {
    if (this.muted || this.volume <= 0) return
    try {
      if (await this.unlock() && !this.muted && this.audioContext) play(this.audioContext.currentTime)
    } catch (error) {
      console.warn('Live sound playback is unavailable.', error)
    }
  }

  stopBackgroundMusic() {
    this.musicDesired = false
    this.pauseBackgroundMusic()
  }

  isBackgroundMusicPlaying() {
    return this.musicTimer !== undefined && this.audioContext?.state === 'running' && !this.muted
  }

  speak(text: string, rate = 0.8, pitch = 1.1, language = 'en-US') {
    if (this.muted || !text.trim()) return
    const request = ++this.speechRequest
    this.speaking = true
    void this.speakAsync(request, text, rate, pitch, language)
  }

  speakPinyin(pinyin: string) {
    this.speak(pinyin, 0.6, 1.0)
  }

  speakEncouragement() {
    this.playEffect('correct')
    const phrases = ['Wonderful!', 'Shabash!', 'That is right!', 'So clever!', 'Very good!']
    const phrase = phrases[Math.floor(Math.random() * phrases.length)]
    this.speak(phrase, 0.9, 1.2)
  }

  speakTryAgain() {
    this.playEffect('wrong')
    const phrases = ['Try again', 'Almost there', 'You can do it', 'Do not give up']
    const phrase = phrases[Math.floor(Math.random() * phrases.length)]
    this.speak(phrase, 0.8, 1.0)
  }

  playEffect(effect: SoundEffect) {
    if (this.muted || this.volume <= 0) return
    void this.playEffectAsync(effect)
  }

  isSpeaking() {
    return this.speaking
  }

  stop() {
    this.speechRequest += 1
    this.synth?.cancel()
    if (Capacitor.isNativePlatform()) void TextToSpeech.stop().catch(() => undefined)
    this.activeOscillators.forEach((oscillator) => {
      try {
        oscillator.stop()
      } catch {
        // The oscillator may already have ended.
      }
    })
    this.activeOscillators.clear()
    this.speaking = false
  }

  suspend() {
    this.audioLifecycleRevision += 1
    this.audioSuspended = true
    this.stop()
    this.pauseBackgroundMusic()
    this.audioTransition = this.audioTransition.then(async () => {
      if (this.audioContext?.state === 'running') await this.audioContext.suspend()
    }).catch((error) => {
      console.warn('Audio playback could not suspend.', error)
    })
    return this.audioTransition
  }

  async resume() {
    const revision = ++this.audioLifecycleRevision
    this.audioSuspended = false
    if (typeof window !== 'undefined') this.synth = window.speechSynthesis
    this.nativeSpeechSupported = undefined
    this.audioTransition = this.audioTransition.then(async () => {
      if (this.audioContext?.state === 'suspended') {
        await this.audioContext.resume()
      }
    }).catch((error) => {
      console.warn('Audio playback could not resume.', error)
    })
    await this.audioTransition
    if (revision === this.audioLifecycleRevision && this.musicDesired && !this.muted) {
      await this.startBackgroundMusic()
    }
  }

  private async speakAsync(request: number, text: string, rate: number, pitch: number, language: string) {
    if (Capacitor.isNativePlatform()) {
      try {
        const supported = await this.isSpeechAvailable(language)
        if (request !== this.speechRequest || this.muted) return
        if (!supported) throw new Error(`Language ${language} is not installed.`)
        await TextToSpeech.stop()
        await TextToSpeech.speak({
          text,
          lang: language,
          rate,
          pitch,
          volume: this.volume,
          queueStrategy: QueueStrategy.Flush,
        })
        if (request === this.speechRequest) this.speaking = false
        return
      } catch (error) {
        console.warn('Native speech failed; falling back to Web Speech.', error)
      }
    }

    if (request !== this.speechRequest || this.muted || !this.synth
      || typeof SpeechSynthesisUtterance === 'undefined') {
      if (request === this.speechRequest) this.speaking = false
      return
    }

    this.synth.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = language
    utterance.rate = rate
    utterance.pitch = pitch
    utterance.volume = this.volume
    const voices = this.synth.getVoices()
    utterance.voice = voices.find((voice) => voice.lang.toLowerCase() === language.toLowerCase())
      ?? voices.find((voice) => voice.lang.toLowerCase().startsWith(language.split('-')[0].toLowerCase()))
      ?? null
    utterance.onend = () => {
      if (request === this.speechRequest) this.speaking = false
    }
    utterance.onerror = (event) => {
      if (request === this.speechRequest) this.speaking = false
      console.warn('Web Speech could not play the requested text.', event.error)
    }
    this.synth.speak(utterance)
  }

  private async playEffectAsync(effect: SoundEffect) {
    try {
      const unlocked = await this.unlock()
      if (!unlocked || this.muted || !this.audioContext) return

      const startTime = this.audioContext.currentTime
      EFFECTS[effect].forEach((step) => this.playTone(step, startTime))
    } catch (error) {
      console.warn('Sound effect playback is unavailable.', error)
    }
  }

  private ensureMusicGain() {
    if (!this.audioContext || this.musicGain) return
    this.musicGain = this.audioContext.createGain()
    this.musicGain.connect(this.audioContext.destination)
    this.updateMusicGain()
  }

  private updateMusicGain() {
    if (!this.audioContext || !this.musicGain) return
    const gain = this.muted ? 0 : MUSIC_MASTER_GAIN * this.volume
    this.musicGain.gain.setTargetAtTime(gain, this.audioContext.currentTime, 0.04)
  }

  private scheduleBackgroundMusic() {
    if (!this.audioContext || this.audioContext.state !== 'running' || this.muted || !this.musicDesired) return
    const scheduleUntil = this.audioContext.currentTime + MUSIC_LOOKAHEAD_SECONDS
    while (this.nextMusicStepAt < scheduleUntil) {
      const at = this.nextMusicStepAt
      const step = this.musicStep
      const inBar = step % 8
      const chord = MUSIC_CHORDS[Math.floor(step / 8) % MUSIC_CHORDS.length]
      const melody = (step < 32 ? MUSIC_MELODY_A : MUSIC_MELODY_B)[step % 32]

      // Lead: a plucky flute-like hook with a soft echo an octave down.
      if (melody) {
        this.playMusicTone(melody, at, MUSIC_STEP_SECONDS * 0.9, 'triangle', 0.12)
        this.playMusicTone(melody / 2, at, MUSIC_STEP_SECONDS * 0.7, 'sine', 0.04)
      }
      // Chord stabs on the off-beats (like a harmonium).
      if (inBar % 2 === 1) chord.triad.forEach((note) => this.playMusicTone(note, at, MUSIC_STEP_SECONDS * 0.55, 'square', 0.012))
      // Bouncy bass following the dhol.
      if (DHOL_LOW.includes(inBar)) this.playMusicTone(chord.bass, at, MUSIC_STEP_SECONDS * 1.4, 'sine', 0.16)
      // Dhol: low boom + high slap, plus a soft shaker on every step.
      if (DHOL_LOW.includes(inBar)) this.playDholBoom(at)
      if (DHOL_HIGH.includes(inBar)) this.playMusicNoise(at, 0.09, 0.09, 1800)
      this.playMusicNoise(at, 0.035, inBar % 2 === 0 ? 0.025 : 0.04, 7000)

      this.musicStep = (step + 1) % MUSIC_LOOP_STEPS
      this.nextMusicStepAt += MUSIC_STEP_SECONDS
    }
  }

  private playDholBoom(startsAt: number) {
    if (!this.audioContext || !this.musicGain) return
    const oscillator = this.audioContext.createOscillator()
    const gain = this.audioContext.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.setValueAtTime(140, startsAt)
    oscillator.frequency.exponentialRampToValueAtTime(55, startsAt + 0.16)
    gain.gain.setValueAtTime(0.0001, startsAt)
    gain.gain.exponentialRampToValueAtTime(0.32, startsAt + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, startsAt + 0.24)
    oscillator.connect(gain)
    gain.connect(this.musicGain)
    this.trackMusicVoice(oscillator, gain, startsAt, startsAt + 0.26)
  }

  private playMusicNoise(startsAt: number, duration: number, level: number, frequency: number) {
    if (!this.audioContext || !this.musicGain) return
    if (!this.noiseBuffer) {
      const length = Math.floor(this.audioContext.sampleRate * 0.5)
      this.noiseBuffer = this.audioContext.createBuffer(1, length, this.audioContext.sampleRate)
      const data = this.noiseBuffer.getChannelData(0)
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
    }
    const source = this.audioContext.createBufferSource()
    source.buffer = this.noiseBuffer
    const filter = this.audioContext.createBiquadFilter()
    filter.type = frequency > 4000 ? 'highpass' : 'bandpass'
    filter.frequency.value = frequency
    const gain = this.audioContext.createGain()
    gain.gain.setValueAtTime(0.0001, startsAt)
    gain.gain.exponentialRampToValueAtTime(level, startsAt + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, startsAt + duration)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(this.musicGain)
    this.trackMusicVoice(source, gain, startsAt, startsAt + duration + 0.02, filter)
  }

  private trackMusicVoice(source: AudioScheduledSourceNode, gain: GainNode, startsAt: number, stopsAt: number, extra?: AudioNode) {
    source.start(startsAt)
    source.stop(stopsAt)
    this.activeMusicVoices.set(source, gain)
    source.addEventListener('ended', () => {
      this.activeMusicVoices.delete(source)
      source.disconnect()
      extra?.disconnect()
      gain.disconnect()
    }, { once: true })
  }

  private playMusicTone(frequency: number, startsAt: number, duration: number, type: OscillatorType, level: number) {
    if (!this.audioContext || !this.musicGain) return
    const endsAt = startsAt + duration
    const oscillator = this.audioContext.createOscillator()
    const gain = this.audioContext.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(frequency, startsAt)
    gain.gain.setValueAtTime(0.0001, startsAt)
    gain.gain.exponentialRampToValueAtTime(level, startsAt + 0.025)
    gain.gain.exponentialRampToValueAtTime(0.0001, endsAt)
    oscillator.connect(gain)
    gain.connect(this.musicGain)
    oscillator.start(startsAt)
    oscillator.stop(endsAt + 0.01)
    this.activeMusicVoices.set(oscillator, gain)
    oscillator.addEventListener('ended', () => {
      this.activeMusicVoices.delete(oscillator)
      oscillator.disconnect()
      gain.disconnect()
    }, { once: true })
  }

  private playTone(step: ToneStep, startTime: number) {
    if (!this.audioContext) return
    const startsAt = startTime + (step.delay ?? 0)
    const endsAt = startsAt + step.duration
    const oscillator = this.audioContext.createOscillator()
    const gain = this.audioContext.createGain()
    oscillator.type = step.type ?? 'sine'
    oscillator.frequency.setValueAtTime(step.frequency, startsAt)
    gain.gain.setValueAtTime(0.0001, startsAt)
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, (step.gain ?? 0.12) * this.volume), startsAt + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, endsAt)
    oscillator.connect(gain)
    gain.connect(this.audioContext.destination)
    oscillator.start(startsAt)
    oscillator.stop(endsAt + 0.01)
    this.activeOscillators.add(oscillator)
    oscillator.addEventListener('ended', () => {
      this.activeOscillators.delete(oscillator)
      oscillator.disconnect()
      gain.disconnect()
    }, { once: true })
  }
}

export const audioManager = new AudioManager()
