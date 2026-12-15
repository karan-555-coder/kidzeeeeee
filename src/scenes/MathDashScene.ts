import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { showResultPanel } from '../ui/gameKit'
import { confetti, createBackPill, enableTapSparkles, popHype, textStyle } from '../ui/theme'
import { onStage, stage } from '../ui/stage'

// Math Dash: a gate runner. A sum appears, two gates race towards you –
// switch lanes and run through the gate with the right answer to grow your crew.

const QUESTIONS = 10
const PLAYER_Z = 0.86

interface Question { text: string; answer: number; wrong: number; spoken: string }
interface Gate { container: Phaser.GameObjects.Container; z: number; correctLane: 0 | 1; resolved: boolean }

export class MathDashScene extends Phaser.Scene {
  private lane: 0 | 1 = 0
  private laneX = 0
  private horizonY = 200
  private bottomY = 720
  private roadTop = 110
  private roadBottom = 820
  private crew = 1
  private correct = 0
  private asked = 0
  private speed = 0.2
  private stripeOffset = 0
  private started = false
  private finished = false
  private gate: Gate | null = null
  private road!: Phaser.GameObjects.Graphics
  private player!: Phaser.GameObjects.Container
  private crewLayer!: Phaser.GameObjects.Container
  private questionText!: Phaser.GameObjects.Text
  private crewText!: Phaser.GameObjects.Text
  private progressText!: Phaser.GameObjects.Text
  private scenery: Array<{ obj: Phaser.GameObjects.Text; z: number; side: number }> = []
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'MathDashScene' })
  }

  create() {
    const { width, height, portrait } = stage(this)
    this.horizonY = portrait ? 380 : 200
    this.roadTop = portrait ? 90 : 110
    this.roadBottom = portrait ? 620 : 820
    this.lane = 0
    this.laneX = -1
    this.crew = 1
    this.correct = 0
    this.asked = 0
    this.speed = 0.2
    this.started = false
    this.finished = false
    this.gate = null
    this.scenery = []

    // Sky + far hills.
    const sky = this.add.graphics()
    const grass = this.add.graphics()
    onStage(this, ({ left, top, bottom, fullWidth }) => {
      this.bottomY = bottom
      sky.clear()
      sky.fillGradientStyle(0x60C5FF, 0x60C5FF, 0xFFE3F1, 0xFFE3F1, 1)
      sky.fillRect(left, top, fullWidth, this.horizonY + 4 - top)
      sky.fillStyle(0x7DD87D, 1)
      sky.fillEllipse(left + fullWidth * 0.17, this.horizonY + 10, fullWidth * 0.47, 120)
      sky.fillEllipse(left + fullWidth * 0.83, this.horizonY + 14, fullWidth * 0.55, 140)
      sky.fillStyle(0xFFD23F, 1)
      sky.fillCircle(left + fullWidth * 0.44, this.horizonY - 50, 34)
      grass.clear()
      grass.fillGradientStyle(0x6FD56F, 0x6FD56F, 0x2FA84F, 0x2FA84F, 1)
      grass.fillRect(left, this.horizonY, fullWidth, bottom - this.horizonY)
    })
    this.road = this.add.graphics()

    for (let i = 0; i < 10; i++) {
      const obj = this.add.text(0, 0, Phaser.Utils.Array.GetRandom(['🌳', '🌴', '🌻', '🏠', '🌳', '🌼']), { fontSize: '64px', fontFamily: 'sans-serif' }).setOrigin(0.5, 1)
      this.scenery.push({ obj, z: i / 10, side: i % 2 === 0 ? -1 : 1 })
    }

    this.crewLayer = this.add.container(0, 0).setDepth(9)
    this.player = this.add.container(width / 2, this.zToY(PLAYER_Z)).setDepth(10)
    const shadow = this.add.ellipse(0, 4, 90, 22, 0x000000, 0.2)
    const runner = this.add.text(0, 0, '🏃', { fontSize: '86px', fontFamily: 'sans-serif' }).setOrigin(0.5, 1).setFlipX(true)
    this.player.add([shadow, runner])
    this.tweens.add({ targets: runner, y: -10, duration: 170, yoyo: true, repeat: -1 })

    // HUD.
    createBackPill(this, 'Play Zone', () => this.leave()).container.setDepth(30)
    // Upright: the question gets its own row under the back button.
    const bannerY = portrait ? 108 : 0
    const banner = this.add.graphics({ y: bannerY }).setDepth(20)
    banner.fillStyle(0x2B2350, 0.2)
    banner.fillRoundedRect(width / 2 - 230, 22, 460, 92, 30)
    banner.fillStyle(0xFFFFFF, 1)
    banner.fillRoundedRect(width / 2 - 230, 14, 460, 92, 30)
    banner.lineStyle(5, 0xFF4F9A, 1)
    banner.strokeRoundedRect(width / 2 - 230, 14, 460, 92, 30)
    this.questionText = this.add.text(width / 2, 60 + bannerY, 'Math Dash 🏃', textStyle(46, '#FF4F9A')).setOrigin(0.5).setDepth(21)
    this.crewText = this.add.text(width - 40, 40, '', { ...textStyle(26, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 6 }).setOrigin(1, 0.5).setDepth(21)
    this.progressText = this.add.text(width - 40, 80, '', { ...textStyle(20, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 5 }).setOrigin(1, 0.5).setDepth(21)
    this.updateHud()
    enableTapSparkles(this)

    const tip = this.add.text(width / 2, portrait ? height * 0.56 : 380, 'Run through the gate with\nthe RIGHT answer!\n\n⬅️ ➡️  or tap left / right\n\nTap to start', {
      ...textStyle(30, '#FFFFFF'), align: 'center', stroke: '#2B2350', strokeThickness: 7,
    }).setOrigin(0.5).setDepth(40)
    this.tweens.add({ targets: tip, scale: { from: 0.97, to: 1.04 }, duration: 700, yoyo: true, repeat: -1 })

    const start = () => {
      if (this.started) return
      this.started = true
      tip.destroy()
      inputManager.setControlProfile(CONTROL_PROFILES.dashPlay)
      this.nextQuestion()
    }
    inputManager.setControlProfile(CONTROL_PROFILES.dashStart)
    this.cleanupInput = inputManager.onInput((action) => {
      if (action === GameAction.BACK) return this.leave()
      if (this.finished) {
        if (action === GameAction.CONFIRM) this.scene.restart()
        return
      }
      if (!this.started) {
        if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) start()
        return
      }
      if (action === GameAction.LEFT) this.setLane(0)
      if (action === GameAction.RIGHT) this.setLane(1)
    })
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.finished || p.worldY < 120 + bannerY) return
      if (!this.started) return start()
      this.setLane(p.worldX < width / 2 ? 0 : 1)
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })
    this.cameras.main.fadeIn(220)
    audioManager.speak('Math Dash! Run through the gate with the right answer!')
  }

  update(_time: number, deltaMs: number) {
    const dt = Math.min(deltaMs, 50) / 1000
    const moving = this.started && !this.finished
    const travel = moving ? this.speed * dt : 0.05 * dt
    this.stripeOffset = (this.stripeOffset + travel * 4) % 1
    this.drawRoad()

    // Smooth lane movement.
    const target = this.lane === 0 ? -1 : 1
    this.laneX = Phaser.Math.Linear(this.laneX, target, Math.min(1, dt * 12))
    this.player.x = this.laneToX(this.laneX, PLAYER_Z)
    this.layoutCrew()

    this.scenery.forEach((s) => {
      s.z += travel
      if (s.z > 1.05) s.z -= 1.05
      const y = this.zToY(s.z)
      const scale = this.zToScale(s.z)
      s.obj.setPosition(stage(this).width / 2 + s.side * (this.roadHalfWidth(s.z) + 60 * scale), y).setScale(scale).setDepth(1 + s.z)
    })

    if (this.gate && moving) {
      const gate = this.gate
      gate.z += this.speed * dt
      gate.container.setPosition(stage(this).width / 2, this.zToY(gate.z)).setScale(this.zToScale(gate.z)).setDepth(5 + gate.z * 4)
      if (!gate.resolved && gate.z >= PLAYER_Z) this.resolveGate(gate)
      if (gate.z > 1.15) {
        gate.container.destroy()
        this.gate = null
        if (this.asked >= QUESTIONS) this.finish()
        else this.nextQuestion()
      }
    }
  }

  private zToY(z: number) { return this.horizonY + (this.bottomY - this.horizonY) * z * z }
  private zToScale(z: number) { return 0.12 + 0.95 * z * z }
  private roadHalfWidth(z: number) { return (this.roadTop + (this.roadBottom - this.roadTop) * z * z) / 2 }
  private laneToX(lane: number, z: number) { return stage(this).width / 2 + lane * this.roadHalfWidth(z) * 0.5 }

  private drawRoad() {
    const g = this.road
    const cx = stage(this).width / 2
    g.clear()
    g.fillStyle(0xF6D7A7, 1)
    g.fillPoints([
      new Phaser.Math.Vector2(cx - this.roadTop / 2 - 12, this.horizonY), new Phaser.Math.Vector2(cx + this.roadTop / 2 + 12, this.horizonY),
      new Phaser.Math.Vector2(cx + this.roadBottom / 2 + 60, this.bottomY), new Phaser.Math.Vector2(cx - this.roadBottom / 2 - 60, this.bottomY),
    ], true)
    g.fillStyle(0x8E7CC3, 1)
    g.fillPoints([
      new Phaser.Math.Vector2(cx - this.roadTop / 2, this.horizonY), new Phaser.Math.Vector2(cx + this.roadTop / 2, this.horizonY),
      new Phaser.Math.Vector2(cx + this.roadBottom / 2, this.bottomY), new Phaser.Math.Vector2(cx - this.roadBottom / 2, this.bottomY),
    ], true)
    // Dashed center line moving towards the player.
    g.fillStyle(0xFFFFFF, 0.9)
    for (let i = 0; i < 8; i++) {
      const z1 = (i / 8 + this.stripeOffset / 8 * 2) % 1
      const z2 = Math.min(1, z1 + 0.05)
      const y1 = this.zToY(z1)
      const y2 = this.zToY(z2)
      const w1 = 2 + 10 * z1 * z1
      const w2 = 2 + 10 * z2 * z2
      g.fillPoints([
        new Phaser.Math.Vector2(cx - w1, y1), new Phaser.Math.Vector2(cx + w1, y1),
        new Phaser.Math.Vector2(cx + w2, y2), new Phaser.Math.Vector2(cx - w2, y2),
      ], true)
    }
  }

  private layoutCrew() {
    // Followers trail behind the runner in a little crowd.
    const followers = Math.min(this.crew - 1, 14)
    while (this.crewLayer.length < followers) {
      const kid = this.add.text(0, 0, Phaser.Utils.Array.GetRandom(['🧒', '👧', '👦', '🧒🏽', '👧🏾', '👦🏻']), { fontSize: '44px', fontFamily: 'sans-serif' }).setOrigin(0.5, 1)
      kid.setScale(0)
      this.tweens.add({ targets: kid, scale: 1, duration: 250, ease: 'Back.easeOut' })
      this.crewLayer.add(kid)
    }
    while (this.crewLayer.length > followers) (this.crewLayer.list[this.crewLayer.length - 1] as Phaser.GameObjects.Text).destroy()
    this.crewLayer.list.forEach((obj, i) => {
      const kid = obj as Phaser.GameObjects.Text
      const row = Math.floor(i / 5)
      const col = i % 5
      kid.x = this.player.x + (col - 2) * 34 + (row % 2) * 16
      kid.y = this.player.y + 28 + row * 22 + Math.sin(this.time.now / 90 + i) * 3
    })
  }

  private setLane(lane: 0 | 1) {
    if (lane === this.lane) return
    this.lane = lane
    audioManager.playEffect('move')
  }

  private makeQuestion(): Question {
    const level = this.asked
    let a: number
    let b: number
    let answer: number
    let text: string
    let spoken: string
    if (level < 4) {
      a = Phaser.Math.Between(1, 5); b = Phaser.Math.Between(1, 5); answer = a + b
      text = `${a} + ${b} = ?`; spoken = `${a} plus ${b}`
    } else if (level < 7) {
      a = Phaser.Math.Between(4, 10); b = Phaser.Math.Between(1, a - 1); answer = a - b
      text = `${a} − ${b} = ?`; spoken = `${a} minus ${b}`
    } else {
      a = Phaser.Math.Between(5, 12); b = Phaser.Math.Between(3, 9); answer = a + b
      text = `${a} + ${b} = ?`; spoken = `${a} plus ${b}`
    }
    let wrong = answer + Phaser.Utils.Array.GetRandom([-2, -1, 1, 2])
    if (wrong < 0) wrong = answer + 1
    return { text, answer, wrong, spoken }
  }

  private nextQuestion() {
    const q = this.makeQuestion()
    this.asked++
    this.speed = 0.2 + this.asked * 0.012
    this.questionText.setText(q.text).setScale(0.4)
    this.tweens.add({ targets: this.questionText, scale: 1, duration: 280, ease: 'Back.easeOut' })
    audioManager.speak(`${q.spoken}?`)
    this.updateHud()

    const correctLane: 0 | 1 = Math.random() < 0.5 ? 0 : 1
    const container = this.add.container(stage(this).width / 2, this.zToY(0)).setScale(this.zToScale(0))
    const halfRoad = this.roadBottom / 2 * 0.5
    ;[0, 1].forEach((lane) => {
      const value = lane === correctLane ? q.answer : q.wrong
      const x = (lane === 0 ? -1 : 1) * halfRoad
      const color = lane === 0 ? 0x38BDF8 : 0xFF9F1C
      const g = this.add.graphics()
      g.fillStyle(0xFFFFFF, 1)
      g.fillRoundedRect(x - halfRoad + 14, -300, 20, 300, 8)
      g.fillRoundedRect(x + halfRoad - 34, -300, 20, 300, 8)
      g.fillStyle(color, 0.35)
      g.fillRect(x - halfRoad + 34, -230, halfRoad * 2 - 68, 230)
      g.fillStyle(color, 1)
      g.fillRoundedRect(x - halfRoad + 6, -330, halfRoad * 2 - 12, 110, 26)
      g.lineStyle(6, 0xFFFFFF, 1)
      g.strokeRoundedRect(x - halfRoad + 6, -330, halfRoad * 2 - 12, 110, 26)
      const label = this.add.text(x, -276, String(value), { ...textStyle(84, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 10 }).setOrigin(0.5)
      container.add([g, label])
    })
    this.gate = { container, z: 0, correctLane, resolved: false }
  }

  private resolveGate(gate: Gate) {
    gate.resolved = true
    const { width } = stage(this)
    if (this.lane === gate.correctLane) {
      this.correct++
      const gained = 3
      this.crew += gained
      audioManager.playEffect('success')
      confetti(this, this.player.x, this.player.y - 80, 20)
      popHype(this, this.player.x, this.player.y - 150, `Correct! +${gained} 🧒`, '#FFFFFF', 40)
      audioManager.speakEncouragement()
    } else {
      this.crew = Math.max(1, this.crew - 1)
      audioManager.playEffect('wrong')
      this.cameras.main.shake(160, 0.006)
      const answerText = this.questionText.text.replace('?', '')
      popHype(this, width / 2, this.horizonY + 100, `Oops! ${answerText}${this.gateAnswer(gate)}`, '#FFFFFF', 36)
    }
    this.updateHud()
  }

  private gateAnswer(gate: Gate) {
    const label = gate.container.list.filter((o) => o instanceof Phaser.GameObjects.Text)[gate.correctLane] as Phaser.GameObjects.Text
    return label.text
  }

  private updateHud() {
    this.crewText.setText(`Crew: ${this.crew} 🧒`)
    this.progressText.setText(`Question ${Math.max(1, this.asked)}/${QUESTIONS} · ✅ ${this.correct}`)
  }

  private finish() {
    if (this.finished) return
    this.finished = true
    const stars = this.correct >= 9 ? 3 : this.correct >= 6 ? 2 : 1
    showResultPanel(this, {
      stars,
      title: stars === 3 ? 'Math Dash champion! 🏆' : 'Great running! 🏃',
      detail: `${this.correct} of ${QUESTIONS} right · crew of ${this.crew}`,
      color: 0xFF4F9A,
      speech: stars === 3 ? 'Wow! You are a super fast math champion!' : 'Great running! Practice makes perfect!',
      resultProfile: CONTROL_PROFILES.learnResult,
      onExit: () => this.leave(),
    })
  }

  private leave() {
    this.scene.start('RelaxationHubScene')
  }
}
