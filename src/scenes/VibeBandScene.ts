import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { useGameStore } from '../store/gameStore'
import { setupGameScreen } from '../ui/gameKit'
import { stage, takeCarried } from '../ui/stage'
import { confetti, createPillButton, popHype, SKIES } from '../ui/theme'

// Vibe Band: a tiny beat maker. Light up boxes and the loop plays them. Every note comes from one
// happy scale, so whatever a child taps sounds good together.

const STEPS = 8
const SPEEDS = [{ label: '🐢 Slow', delay: 320 }, { label: '🐇 Fast', delay: 210 }]
const BAND: Array<{ emoji: string; color: number; play: (step: number) => void }> = [
  { emoji: '🥁', color: 0xFF4F9A, play: () => audioManager.playBandSound('boom') },
  { emoji: '👏', color: 0xFB923C, play: () => audioManager.playBandSound('clap') },
  { emoji: '🎸', color: 0xFACC15, play: (step) => audioManager.playNote([130.81, 130.81, 196, 196, 220, 220, 174.61, 196][step], 0.32, 'triangle', 0.22) },
  { emoji: '🎹', color: 0x22C55E, play: (step) => audioManager.playNote([523.25, 659.25, 783.99, 659.25, 880, 783.99, 659.25, 587.33][step], 0.28, 'triangle', 0.16) },
  { emoji: '🔔', color: 0x38BDF8, play: (step) => audioManager.playNote([1046.5, 1174.66, 1318.51, 1174.66, 1567.98, 1318.51, 1174.66, 1046.5][step], 0.4, 'sine', 0.1) },
]
const STARTER_BEAT = ['x---x---', '--x---x-', '--------', 'x-------', '--------']
const SURPRISES = [
  ['x--x--x-', '--x---x-', 'x-x-x-x-', 'x-x-xx--', '------x-'],
  ['x-x-x-x-', '-x-x-x-x', 'x---x---', '--x---xx', 'x-------'],
  ['x---xx--', '--x---x-', 'xx--xx--', '-x-x-x-x', '---x---x'],
]
const DANCERS = ['🐼', '🦄', '🐯', '🐸', '🦊']
const CHANGES_FOR_REWARD = 6

export class VibeBandScene extends Phaser.Scene {
  private beat: boolean[][] = []
  private cells: Phaser.GameObjects.Graphics[][] = []
  private playhead!: Phaser.GameObjects.Rectangle
  private cursor!: Phaser.GameObjects.Graphics
  private cursorCell = { row: 0, step: 0 }
  private dancers: Phaser.GameObjects.Text[] = []
  private timer: Phaser.Time.TimerEvent | null = null
  private step = 0
  private cellW = 98
  private cellH = 80
  private gridLeft = 250
  private gridTop = 176
  private danceY = 640
  private speed = 0
  private changes = 0
  private playText!: Phaser.GameObjects.Text
  private speedText!: Phaser.GameObjects.Text
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'VibeBandScene' })
  }

  create() {
    const { portrait } = stage(this)
    const carried = takeCarried<{ beat: string[]; speed: number; changes: number }>(this)
    this.cellW = portrait ? 74 : 98
    this.cellH = portrait ? 116 : 80
    this.gridLeft = portrait ? 144 : 250
    this.gridTop = portrait ? 290 : 176
    this.danceY = portrait ? 1180 : 640
    this.step = 0
    this.speed = carried?.speed ?? 0
    this.changes = carried?.changes ?? 0
    this.cells = []
    this.timer = null
    this.cursorCell = { row: 0, step: 0 }
    audioManager.holdBackgroundMusic(true)

    setupGameScreen(this, SKIES.neon, 'Vibe Band 🎹', 'Tap the boxes and make your own beat!', () => this.leave())
    this.playhead = this.add.rectangle(0, this.gridTop + (BAND.length * this.cellH) / 2 - this.cellH / 2, this.cellW, BAND.length * this.cellH + 12, 0xFFFFFF, 0.22).setVisible(false)
    this.createGrid()
    this.cursor = this.add.graphics().setVisible(false)
    this.cursor.lineStyle(6, 0xFFFFFF, 1)
    this.cursor.strokeRoundedRect(-this.cellW / 2 + 2, -this.cellH / 2 + 2, this.cellW - 4, this.cellH - 4, 20)
    this.createButtons()
    this.dancers = DANCERS.map((emoji, i) => this.add.text(portrait ? 80 + i * 140 : this.gridLeft + 60 + i * 170, this.danceY, emoji, { fontSize: '74px', fontFamily: 'sans-serif' }).setOrigin(0.5))
    this.loadBeat(carried?.beat ?? STARTER_BEAT)
    this.setPlaying(true)

    inputManager.setControlProfile(CONTROL_PROFILES.bandPlay)
    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
      audioManager.holdBackgroundMusic(false)
    })
    this.cameras.main.fadeIn(220)
    audioManager.speak('Make your own beat! Tap the boxes.')
  }

  /** Keeps the beat when the device is turned. */
  carryOver(): unknown {
    return { beat: this.beat.map((row) => row.map((on) => (on ? 'x' : '-')).join('')), speed: this.speed, changes: this.changes }
  }

  private cellPosition(row: number, step: number) {
    return { x: this.gridLeft + step * this.cellW, y: this.gridTop + row * this.cellH }
  }

  private createGrid() {
    BAND.forEach((sound, row) => {
      const icon = this.add.text(stage(this).portrait ? 52 : this.gridLeft - 115, this.gridTop + row * this.cellH, sound.emoji, { fontSize: '54px', fontFamily: 'sans-serif' })
        .setOrigin(0.5).setInteractive({ useHandCursor: true })
      icon.on('pointerdown', () => {
        sound.play(0)
        this.tweens.add({ targets: icon, scale: { from: 1.35, to: 1 }, duration: 200 })
      })
      this.cells.push(Array.from({ length: STEPS }, (_, step) => {
        const { x, y } = this.cellPosition(row, step)
        const hit = this.add.rectangle(x, y, this.cellW, this.cellH, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
        hit.on('pointerdown', () => this.toggle(row, step))
        return this.add.graphics({ x, y })
      }))
    })
  }

  private createButtons() {
    const { portrait } = stage(this)
    // Wide: a column on the right. Upright: two rows under the boxes.
    const spot = (i: number) => (portrait ? { x: 190 + (i % 2) * 340, y: 925 + Math.floor(i / 2) * 96 } : { x: 1150, y: 190 + i * 90 })
    const add = (i: number, label: string, color: number, press: () => void) =>
      createPillButton(this, spot(i).x, spot(i).y, label, color, press, { width: portrait ? 310 : 190, height: portrait ? 78 : 66, size: portrait ? 30 : 25 }).text
    this.playText = add(0, '', 0x22C55E, () => this.setPlaying(!this.timer))
    this.speedText = add(1, SPEEDS[this.speed].label, 0x0EA5E9, () => {
      this.speed = (this.speed + 1) % SPEEDS.length
      this.speedText.setText(SPEEDS[this.speed].label)
      if (this.timer) this.setPlaying(true)
    })
    add(2, '🎲 Surprise', 0xA855F7, () => {
      this.loadBeat(Phaser.Utils.Array.GetRandom(SURPRISES))
      if (!this.timer) this.setPlaying(true)
    })
    add(3, '🧹 Clear', 0xF97316, () => this.loadBeat(BAND.map(() => '-'.repeat(STEPS))))
  }

  private loadBeat(pattern: string[]) {
    this.beat = pattern.map((row) => [...row].map((mark) => mark === 'x'))
    this.beat.forEach((row, r) => row.forEach((_, s) => this.paintCell(r, s)))
  }

  private paintCell(row: number, step: number) {
    const g = this.cells[row][step]
    const on = this.beat[row][step]
    const w = this.cellW - 14
    const h = this.cellH - 14
    g.clear()
    g.fillStyle(on ? BAND[row].color : 0xFFFFFF, on ? 1 : step % 4 === 0 ? 0.26 : 0.16)
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 16)
    if (!on) return
    g.fillStyle(0xFFFFFF, 0.35)
    g.fillRoundedRect(-w / 2 + 8, -h / 2 + 6, w - 16, 14, 7)
    g.lineStyle(4, 0xFFFFFF, 1)
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 16)
  }

  private toggle(row: number, step: number) {
    const on = !this.beat[row][step]
    this.beat[row][step] = on
    this.paintCell(row, step)
    if (on) BAND[row].play(step)
    this.tweens.add({ targets: this.cells[row][step], scale: { from: 1.2, to: 1 }, duration: 180 })
    this.changes++
    if (this.changes === CHANGES_FOR_REWARD) {
      useGameStore.getState().addStars(2)
      const { width, height } = stage(this)
      confetti(this, width / 2, height / 2, 34)
      popHype(this, width / 2, height / 2 - 20, 'Rockstar! 🎸 +2 ⭐', '#FFFFFF', 54)
    }
  }

  private setPlaying(playing: boolean) {
    this.timer?.remove()
    this.timer = null
    this.playhead.setVisible(playing)
    this.playText.setText(playing ? '⏸ Stop' : '▶ Play')
    if (!playing) return
    this.step = 0
    this.timer = this.time.addEvent({ delay: SPEEDS[this.speed].delay, loop: true, startAt: SPEEDS[this.speed].delay, callback: () => this.playStep() })
  }

  private playStep() {
    const { step } = this
    this.playhead.setX(this.cellPosition(0, step).x)
    let sounds = 0
    BAND.forEach((sound, row) => {
      if (!this.beat[row][step]) return
      sounds++
      sound.play(step)
      this.tweens.add({ targets: this.cells[row][step], scale: { from: 1.18, to: 1 }, duration: 160 })
      this.tweens.add({ targets: this.dancers[row], y: { from: this.danceY - 44, to: this.danceY }, angle: { from: step % 2 ? 14 : -14, to: 0 }, duration: 190, ease: 'Quad.easeOut' })
    })
    if (sounds >= 4) confetti(this, this.cellPosition(0, step).x, this.gridTop - 26, 4)
    this.step = (step + 1) % STEPS
  }

  private handleInput(action: GameAction) {
    if (action === GameAction.BACK) return this.leave()
    if (action === GameAction.PAUSE) return this.setPlaying(!this.timer)
    const cell = this.cursorCell
    if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) {
      if (this.cursor.visible) this.toggle(cell.row, cell.step)
    } else if (this.cursor.visible) {
      if (action === GameAction.LEFT) cell.step = (cell.step + STEPS - 1) % STEPS
      if (action === GameAction.RIGHT) cell.step = (cell.step + 1) % STEPS
      if (action === GameAction.UP) cell.row = (cell.row + BAND.length - 1) % BAND.length
      if (action === GameAction.DOWN) cell.row = (cell.row + 1) % BAND.length
    }
    const { x, y } = this.cellPosition(cell.row, cell.step)
    this.cursor.setPosition(x, y).setVisible(true)
  }

  private leave() {
    audioManager.stop()
    this.scene.start('RelaxationHubScene')
  }
}
