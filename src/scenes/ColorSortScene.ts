import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addStatChip, setupGameScreen, showResultPanel } from '../ui/gameKit'
import { confetti, createPillButton, popHype, SKIES, textStyle } from '../ui/theme'
import { stage, takeCarried } from '../ui/stage'

// Color Sort: tap a tube to pick up the top ball, tap another to drop it.
// Fill every tube with one color. Tara says each color's name, so kids learn colors.

const CAPACITY = 4
const BALL = 56
const TUBE_W = 78
const TUBE_H = CAPACITY * (BALL + 6) + 30
const PALETTE_COLORS = [
  { name: 'Red', color: 0xEF4444, emoji: '🍎' },
  { name: 'Blue', color: 0x3B82F6, emoji: '💧' },
  { name: 'Yellow', color: 0xFACC15, emoji: '🍌' },
  { name: 'Green', color: 0x22C55E, emoji: '🌿' },
  { name: 'Purple', color: 0xA855F7, emoji: '🍇' },
  { name: 'Orange', color: 0xF97316, emoji: '🍊' },
]
const COLORS = 4
const EMPTY_TUBES = 2

interface Tube {
  balls: number[]
  x: number
  y: number
  glass: Phaser.GameObjects.Graphics
  label: Phaser.GameObjects.Text
  done: boolean
}

export class ColorSortScene extends Phaser.Scene {
  private tubes: Tube[] = []
  private ballObjects: Phaser.GameObjects.Container[] = []
  private cursor = 0
  private held: number | null = null
  private heldFrom = -1
  private heldBall: Phaser.GameObjects.Container | null = null
  private moves = 0
  private finished = false
  private movesText!: Phaser.GameObjects.Text
  private colorText!: Phaser.GameObjects.Text
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'ColorSortScene' })
  }

  create() {
    this.tubes = []
    this.ballObjects = []
    this.cursor = 0
    this.held = null
    this.heldFrom = -1
    this.heldBall = null
    this.moves = 0
    this.finished = false
    const { width, portrait } = stage(this)
    const carried = takeCarried<{ tubes: number[][]; moves: number }>(this)
    const topY = portrait ? 252 : 160

    setupGameScreen(this, SKIES.sunny, 'Color Sort 🎨', 'Tap a tube, then tap where the ball should go. One color in each tube!', () => this.leave())
    this.movesText = addStatChip(this, portrait ? 115 : 150, topY, 'Moves: 0', 0xFFF4C2)
    this.colorText = this.add.text(width / 2, portrait ? topY : 150, '', { ...textStyle(34, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 7 }).setOrigin(0.5)
    createPillButton(this, width - (portrait ? 115 : 140), topY, '🔀 New puzzle', 0x8B5CF6, () => this.scene.restart(), { width: portrait ? 190 : 200, height: 48, size: 19 })

    this.buildTubes(carried?.tubes)
    if (carried) {
      this.moves = carried.moves
      this.movesText.setText(`Moves: ${this.moves}`)
    }
    this.renderBalls()
    this.updateCursor()

    inputManager.setControlProfile(CONTROL_PROFILES.sortPlay)
    this.cleanupInput = inputManager.onInput((action) => {
      if (action === GameAction.BACK) return this.leave()
      if (this.finished) {
        if (action === GameAction.CONFIRM) this.scene.restart()
        return
      }
      if (action === GameAction.LEFT) this.moveCursor(-1)
      if (action === GameAction.RIGHT) this.moveCursor(1)
      if (action === GameAction.CONFIRM || action === GameAction.OPTION_1 || action === GameAction.UP) this.pressTube(this.cursor)
      if (action === GameAction.DOWN && this.held !== null) this.pressTube(this.heldFrom)
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })
    this.cameras.main.fadeIn(220)
    audioManager.speak('Sort the colors! Put the same color balls together.')
  }

  /** Keeps the puzzle when the device is turned. A ball in the air goes back to its tube. */
  carryOver(): unknown {
    if (this.finished || this.tubes.filter((tube) => tube.done).length === COLORS) return null
    return { tubes: this.tubes.map((tube) => tube.balls), moves: this.moves }
  }

  private buildTubes(saved?: number[][]) {
    const colors = Phaser.Utils.Array.Shuffle([...PALETTE_COLORS.keys()]).slice(0, COLORS)
    let pool: number[] = []
    colors.forEach((c) => { for (let i = 0; i < CAPACITY; i++) pool.push(c) })
    // Shuffle until no tube starts already finished.
    for (let attempt = 0; attempt < 50; attempt++) {
      pool = Phaser.Utils.Array.Shuffle(pool)
      const chunks = Array.from({ length: COLORS }, (_, i) => pool.slice(i * CAPACITY, (i + 1) * CAPACITY))
      if (chunks.every((chunk) => new Set(chunk).size > 1)) break
    }
    const count = COLORS + EMPTY_TUBES
    const { width, portrait } = stage(this)
    const perRow = portrait ? 3 : count
    const spacing = portrait ? 215 : 150
    for (let i = 0; i < count; i++) {
      const x = width / 2 + ((i % perRow) - (perRow - 1) / 2) * spacing
      const y = portrait ? 560 + Math.floor(i / perRow) * 440 : 430
      const balls = saved ? saved[i] : i < COLORS ? pool.slice(i * CAPACITY, (i + 1) * CAPACITY) : []
      const glass = this.add.graphics()
      this.drawGlass(glass, x, y, false)
      const label = this.add.text(x, y + TUBE_H / 2 + 30, '', textStyle(20, '#FFFFFF')).setOrigin(0.5)
      const hit = this.add.rectangle(x, y - 30, TUBE_W + 50, TUBE_H + 120, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
      hit.on('pointerdown', () => {
        if (this.finished) return
        this.cursor = i
        this.updateCursor()
        this.pressTube(i)
      })
      const done = balls.length === CAPACITY && new Set(balls).size === 1
      if (done) label.setText(`${PALETTE_COLORS[balls[0]].emoji} ${PALETTE_COLORS[balls[0]].name}`)
      this.tubes.push({ balls, x, y, glass, label, done })
    }
  }

  private drawGlass(g: Phaser.GameObjects.Graphics, x: number, y: number, active: boolean) {
    g.clear()
    if (active) {
      g.fillStyle(0xFFFFFF, 0.35)
      g.fillRoundedRect(x - TUBE_W / 2 - 14, y - TUBE_H / 2 - 14, TUBE_W + 28, TUBE_H + 28, 44)
    }
    g.fillStyle(0xFFFFFF, 0.55)
    g.fillRoundedRect(x - TUBE_W / 2, y - TUBE_H / 2, TUBE_W, TUBE_H, { tl: 10, tr: 10, bl: 38, br: 38 })
    g.lineStyle(5, active ? 0x8B5CF6 : 0xFFFFFF, 1)
    g.strokeRoundedRect(x - TUBE_W / 2, y - TUBE_H / 2, TUBE_W, TUBE_H, { tl: 10, tr: 10, bl: 38, br: 38 })
    g.fillStyle(0xFFFFFF, 0.7)
    g.fillRoundedRect(x - TUBE_W / 2 + 10, y - TUBE_H / 2 + 14, 8, TUBE_H - 50, 4)
  }

  private ballY(tube: Tube, index: number) {
    return tube.y + TUBE_H / 2 - 18 - BALL / 2 - index * (BALL + 6)
  }

  private makeBall(colorIndex: number, x: number, y: number) {
    const info = PALETTE_COLORS[colorIndex]
    const c = this.add.container(x, y)
    const g = this.add.graphics()
    g.fillStyle(0x000000, 0.16)
    g.fillCircle(2, 4, BALL / 2)
    g.fillStyle(info.color, 1)
    g.fillCircle(0, 0, BALL / 2)
    g.fillStyle(0xFFFFFF, 0.45)
    g.fillCircle(-9, -10, 9)
    c.add(g)
    return c
  }

  private renderBalls() {
    this.ballObjects.forEach((b) => b.destroy())
    this.ballObjects = []
    this.tubes.forEach((tube) => {
      tube.balls.forEach((color, i) => {
        if (this.held !== null && tube === this.tubes[this.heldFrom] && i === tube.balls.length - 1) return
        this.ballObjects.push(this.makeBall(color, tube.x, this.ballY(tube, i)))
      })
    })
  }

  private moveCursor(delta: number) {
    this.cursor = Phaser.Math.Wrap(this.cursor + delta, 0, this.tubes.length)
    audioManager.playEffect('move')
    this.updateCursor()
  }

  private updateCursor() {
    this.tubes.forEach((tube, i) => this.drawGlass(tube.glass, tube.x, tube.y, i === this.cursor))
    if (this.heldBall) {
      const tube = this.tubes[this.cursor]
      this.tweens.add({ targets: this.heldBall, x: tube.x, y: tube.y - TUBE_H / 2 - 50, duration: 140 })
    }
  }

  private pressTube(index: number) {
    const tube = this.tubes[index]
    if (this.held === null) {
      if (tube.balls.length === 0 || tube.done) {
        audioManager.playEffect('hit')
        return
      }
      const color = tube.balls[tube.balls.length - 1]
      this.held = color
      this.heldFrom = index
      this.renderBalls()
      this.heldBall = this.makeBall(color, tube.x, this.ballY(tube, tube.balls.length - 1)).setDepth(20)
      this.tweens.add({ targets: this.heldBall, y: tube.y - TUBE_H / 2 - 50, duration: 160, ease: 'Back.easeOut' })
      const info = PALETTE_COLORS[color]
      this.colorText.setText(`${info.emoji} ${info.name}`).setColor(`#${info.color.toString(16).padStart(6, '0')}`)
      this.tweens.add({ targets: this.colorText, scale: { from: 1.4, to: 1 }, duration: 200 })
      audioManager.playEffect('tap')
      audioManager.speak(info.name, 0.9, 1.2)
      return
    }

    // Dropping.
    if (index === this.heldFrom) {
      this.dropHeld(index, false)
      return
    }
    const top = tube.balls[tube.balls.length - 1]
    if (tube.balls.length >= CAPACITY || (top !== undefined && top !== this.held)) {
      audioManager.playEffect('wrong')
      popHype(this, tube.x, tube.y - TUBE_H / 2 - 100, tube.balls.length >= CAPACITY ? 'Full!' : 'Same color only!', '#FFFFFF', 26)
      this.tweens.add({ targets: this.heldBall, x: '+=10', duration: 50, yoyo: true, repeat: 3 })
      return
    }
    this.dropHeld(index, true)
  }

  private dropHeld(index: number, moved: boolean) {
    const from = this.tubes[this.heldFrom]
    const to = this.tubes[index]
    const color = this.held as number
    if (moved) {
      from.balls.pop()
      to.balls.push(color)
      this.moves++
      this.movesText.setText(`Moves: ${this.moves}`)
    }
    const ball = this.heldBall
    this.held = null
    this.heldFrom = -1
    this.heldBall = null
    if (ball) {
      this.tweens.add({
        targets: ball,
        x: to.x,
        y: this.ballY(to, to.balls.length - 1),
        duration: 200,
        ease: 'Bounce.easeOut',
        onComplete: () => {
          ball.destroy()
          this.renderBalls()
        },
      })
    }
    audioManager.playEffect('drop')
    if (moved) this.checkTube(to)
  }

  private checkTube(tube: Tube) {
    if (tube.done || tube.balls.length !== CAPACITY || new Set(tube.balls).size !== 1) return
    tube.done = true
    const info = PALETTE_COLORS[tube.balls[0]]
    tube.label.setText(`${info.emoji} ${info.name}`)
    confetti(this, tube.x, tube.y - TUBE_H / 2, 16)
    popHype(this, tube.x, tube.y - TUBE_H / 2 - 60, `All ${info.name}! ✨`, '#FFFFFF', 30)
    audioManager.playEffect('success')
    audioManager.speak(`All ${info.name}!`, 0.9, 1.2)
    const doneCount = this.tubes.filter((t) => t.done).length
    if (doneCount === COLORS) this.time.delayedCall(900, () => this.finish())
  }

  private finish() {
    this.finished = true
    const stars = this.moves <= 22 ? 3 : this.moves <= 34 ? 2 : 1
    showResultPanel(this, {
      stars,
      title: 'Color master! 🌈',
      detail: `Sorted every color in ${this.moves} moves`,
      color: 0xF97316,
      speech: 'Wonderful! You sorted all the colors!',
      resultProfile: CONTROL_PROFILES.learnResult,
      onExit: () => this.leave(),
    })
  }

  private leave() {
    this.scene.start('RelaxationHubScene')
  }
}
