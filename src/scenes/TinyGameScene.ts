import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager, type ControlProfile } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { setupGameScreen, showResultPanel } from '../ui/gameKit'
import { confetti, popHype, shade, textStyle, type SkyTheme } from '../ui/theme'
import { stage, takeCarried } from '../ui/stage'

// Shared base for the Tiny Stars games (ages 3 to 5). Players cannot read yet, so every prompt is
// spoken and can be replayed, targets are big, nothing is timed and a wrong tap never ends the game.

export interface TinyTarget {
  container: Phaser.GameObjects.Container
  radius: number
  enabled: boolean
  press: () => void
}

interface TinyGameOptions {
  title: string
  sky: SkyTheme
  color: number
  rounds: number
  resultTitle: string
  resultDetail: string
  controls?: ControlProfile
  /** Where the back button leads. Defaults to the Tiny Stars hub. */
  home?: { scene: string; label: string }
}

const TINY_HOME = { scene: 'TinyHubScene', label: 'Tiny Stars' }

const PRAISE = ['Yay! 🎉', 'Slay! ✨', 'You did it! 🌟', 'So smart! 🧠', 'Woohoo! 🥳']
export const TINY_COLORS = [0xFF4F9A, 0x8B5CF6, 0x0EA5E9, 0x22C55E, 0xF97316]

export abstract class TinyGameScene extends Phaser.Scene {
  protected round = 0
  protected mistakes = 0
  protected busy = false
  protected finished = false
  protected targets: TinyTarget[] = []
  /** Objects for the current round. Cleared before the next one starts. */
  protected layer!: Phaser.GameObjects.Container
  /** Grid width used by the up and down keys. */
  protected columns = 1

  private options!: TinyGameOptions
  private focusIndex = -1
  private focusRing!: Phaser.GameObjects.Graphics
  private promptText!: Phaser.GameObjects.Text
  private promptSpeech = ''
  private dots!: Phaser.GameObjects.Graphics
  private cleanupInput: (() => void) | null = null

  protected abstract beginRound(): void

  private get home() {
    return this.options.home ?? TINY_HOME
  }

  protected setup(options: TinyGameOptions) {
    this.options = options
    const carried = takeCarried<{ round: number; mistakes: number }>(this)
    this.round = carried?.round ?? 0
    this.mistakes = carried?.mistakes ?? 0
    this.busy = false
    this.finished = false
    this.targets = []
    this.focusIndex = -1
    this.columns = 1

    setupGameScreen(this, options.sky, options.title, '', () => this.leave(), this.home.label)
    this.createPrompt()
    this.dots = this.add.graphics()
    this.drawDots()
    this.layer = this.add.container(0, 0)
    this.focusRing = this.add.graphics().setDepth(30).setVisible(false)

    inputManager.setControlProfile(options.controls ?? CONTROL_PROFILES.navigation)
    this.cleanupInput = inputManager.onInput((action) => {
      if (action === GameAction.BACK) this.leave()
      else if (!this.finished) this.handleAction(action)
      else if (action === GameAction.CONFIRM) this.scene.restart()
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })
    this.cameras.main.fadeIn(220)
    this.beginRound()
  }

  /** Keeps the place in the game when the device is turned. The current round starts over. */
  carryOver(): unknown {
    if (this.finished || (this.options.rounds > 0 && this.round >= this.options.rounds)) return null
    return { round: this.round, mistakes: this.mistakes }
  }

  update() {
    const target = this.targets[this.focusIndex]
    const visible = Boolean(target?.enabled) && !this.busy && !this.finished
    this.focusRing.setVisible(visible)
    if (visible) this.focusRing.setPosition(target.container.x, target.container.y)
  }

  // ---------- Prompt and progress ----------

  private createPrompt() {
    const { width, portrait } = stage(this)
    const w = portrait ? 670 : 760
    const h = portrait ? 78 : 66
    const y = portrait ? 208 : 119
    const g = this.add.graphics()
    g.fillStyle(0x2B2350, 0.18)
    g.fillRoundedRect(width / 2 - w / 2, y - h / 2 + 6, w, h, h / 2)
    g.fillStyle(0xFFFFFF, 1)
    g.fillRoundedRect(width / 2 - w / 2, y - h / 2, w, h, h / 2)
    this.add.text(width / 2 - w / 2 + 40, y + 1, '🔊', { fontSize: '34px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    this.promptText = this.add.text(width / 2 + 20, y + 1, '', textStyle(portrait ? 33 : 29)).setOrigin(0.5)
    const hit = this.add.rectangle(width / 2, y, w, h + 4, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
    hit.on('pointerdown', () => audioManager.speak(this.promptSpeech))
  }

  /** Shows the prompt and reads it aloud. Tapping the bar repeats it. */
  protected setPrompt(text: string, speech = text) {
    this.promptText.setText(text).setScale(1)
    // Long questions shrink to stay inside the bar.
    this.promptText.setScale(Math.min(1, (stage(this).portrait ? 560 : 650) / this.promptText.width))
    this.promptSpeech = speech
    audioManager.speak(speech)
  }

  private drawDots() {
    const { rounds } = this.options
    this.dots.clear()
    for (let i = 0; i < rounds; i++) {
      const x = stage(this).width - 36 - (rounds - 1 - i) * 28
      this.dots.fillStyle(0x2B2350, 0.3)
      this.dots.fillCircle(x, 50, 12)
      this.dots.fillStyle(i < this.round ? 0xFACC15 : 0xFFFFFF, 1)
      this.dots.fillCircle(x, 50, 9)
    }
  }

  // ---------- Targets ----------

  /** A big round button with a letter, number or picture. */
  protected addBubble(x: number, y: number, radius: number, label: string, color: number, press: () => void, fontSize = radius) {
    const container = this.add.container(x, y)
    const g = this.add.graphics()
    g.fillStyle(0x2B2350, 0.2)
    g.fillCircle(0, 8, radius)
    g.fillStyle(shade(color, -0.2), 1)
    g.fillCircle(0, 4, radius)
    g.fillStyle(color, 1)
    g.fillCircle(0, 0, radius)
    g.fillStyle(0xFFFFFF, 0.3)
    g.fillEllipse(-radius * 0.25, -radius * 0.55, radius * 0.8, radius * 0.35)
    g.lineStyle(5, 0xFFFFFF, 1)
    g.strokeCircle(0, 0, radius)
    const text = this.add.text(0, 2, label, textStyle(fontSize, color === 0xFFFFFF ? '#2B2350' : '#FFFFFF')).setOrigin(0.5)
    container.add([g, text])
    return this.addTarget(container, radius, press)
  }

  protected addTarget(container: Phaser.GameObjects.Container, radius: number, press: () => void): TinyTarget {
    const target: TinyTarget = { container, radius, enabled: true, press }
    const hit = this.add.circle(0, 0, radius + 8, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
    hit.on('pointerdown', () => this.pressTarget(target))
    container.add(hit)
    this.layer.add(container)
    this.targets.push(target)
    return target
  }

  private pressTarget(target: TinyTarget) {
    if (this.busy || this.finished || !target.enabled) return
    target.press()
  }

  /** An answer bubble. A wrong one fades out, so the choices get easier instead of the child failing. */
  protected addChoice(index: number, label: string, color: number, correct: boolean, onCorrect: () => void, onWrong: () => void) {
    const { x, y } = this.choiceSpot(index)
    const size = stage(this).portrait ? 82 : 62
    const target = this.addBubble(x, y, size, label, color, () => this.answer(target, correct, onCorrect, onWrong), size * 0.94)
    return target
  }

  /** The three answer bubbles, along the bottom. */
  protected choiceSpot(index: number) {
    const { width, height, portrait } = stage(this)
    return { x: width / 2 + (index - 1) * (portrait ? 215 : 200), y: height - (portrait ? 150 : 120) }
  }

  protected answer(target: TinyTarget, correct: boolean, onCorrect: () => void, onWrong: () => void) {
    if (correct) {
      this.busy = true
      audioManager.playEffect('correct')
      confetti(this, target.container.x, target.container.y, 26)
      popHype(this, stage(this).width / 2, stage(this).portrait ? 310 : 210, Phaser.Utils.Array.GetRandom(PRAISE), '#FFFFFF', 46)
      onCorrect()
      return
    }
    this.mistakes++
    target.enabled = false
    audioManager.playEffect('wrong')
    this.tweens.add({
      targets: target.container,
      x: target.container.x + 10,
      duration: 60,
      yoyo: true,
      repeat: 2,
      onComplete: () => target.container.setAlpha(0.35),
    })
    onWrong()
  }

  // ---------- Round flow ----------

  protected clearLayer() {
    this.tweens.killTweensOf(this.layer.getAll())
    this.layer.removeAll(true)
    this.targets = []
    this.focusIndex = -1
  }

  protected completeRound(delay: number) {
    this.busy = true
    this.round++
    this.drawDots()
    this.time.delayedCall(delay, () => {
      if (this.round >= this.options.rounds) return this.finish()
      this.clearLayer()
      this.busy = false
      this.beginRound()
    })
  }

  protected finish() {
    if (this.finished) return
    this.finished = true
    showResultPanel(this, {
      stars: this.mistakes <= 1 ? 3 : this.mistakes <= 4 ? 2 : 1,
      title: this.options.resultTitle,
      detail: this.options.resultDetail,
      color: this.options.color,
      speech: 'Hooray! You did it! You are a superstar!',
      resultProfile: CONTROL_PROFILES.learnResult,
      onExit: () => this.leave(),
      exitLabel: this.home.label,
    })
  }

  protected leave() {
    audioManager.stop()
    this.scene.start(this.home.scene)
  }

  // ---------- Keyboard and gamepad ----------

  protected handleAction(action: GameAction) {
    if (action === GameAction.LEFT) this.moveFocus(-1)
    else if (action === GameAction.RIGHT) this.moveFocus(1)
    else if (action === GameAction.UP) this.moveFocus(-this.columns)
    else if (action === GameAction.DOWN) this.moveFocus(this.columns)
    else if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) {
      const target = this.targets[this.focusIndex]
      if (target) this.pressTarget(target)
    }
  }

  private moveFocus(step: number) {
    const count = this.targets.length
    if (count === 0) return
    let index = this.focusIndex < 0 ? (step > 0 ? -step : 0) : this.focusIndex
    for (let i = 0; i < count; i++) {
      index = (((index + step) % count) + count) % count
      if (this.targets[index].enabled) break
    }
    this.focusIndex = index
    const { radius } = this.targets[index]
    this.focusRing.clear()
    this.focusRing.lineStyle(8, 0xFACC15, 1)
    this.focusRing.strokeCircle(0, 0, radius + 10)
    audioManager.playEffect('move')
  }
}
