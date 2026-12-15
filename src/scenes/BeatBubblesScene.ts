import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { useGameStore } from '../store/gameStore'
import { enableTapSparkles, confetti, createBackPill, createPillButton, drawSky, popHype, SKIES, textStyle } from '../ui/theme'
import { COVER, stage } from '../ui/stage'

// Gen Z neon rhythm game: emoji bubbles rise up four lanes on the beat.
// Pop them anywhere for points, or right on the glowing beat line for a Perfect.

const LANES = [
  { action: GameAction.LEFT, key: '◀', color: 0xF472B6 },
  { action: GameAction.DOWN, key: '▼', color: 0x22D3EE },
  { action: GameAction.UP, key: '▲', color: 0xFACC15 },
  { action: GameAction.RIGHT, key: '▶', color: 0xA78BFA },
]
const BUBBLE_EMOJIS = ['😎', '🎧', '🦄', '💖', '🔥', '⭐', '🍭', '🎵', '🐼', '🌈', '🥳', '🦋']
const PERFECT = ['Perfect! ✨', 'Slay! 💅', 'Vibe check ✅', 'Lit! 🔥', 'GOAT! 🐐', 'Iconic! 💖', 'No cap! 🧢']
const COMBO_SHOUTS: Record<number, string> = { 5: 'On fire! 🔥', 10: 'Unstoppable! 🚀', 15: 'Legend mode! 👑', 25: 'Beat boss! 🎧' }

const GAME_SECONDS = 45
const PERFECT_RANGE = 48
const LANE_W = 150

interface Bubble {
  lane: number
  container: Phaser.GameObjects.Container
  speed: number
  popped: boolean
}

export class BeatBubblesScene extends Phaser.Scene {
  private bubbles: Bubble[] = []
  private laneX: number[] = []
  private laneFlash: Phaser.GameObjects.Rectangle[] = []
  private score = 0
  private combo = 0
  private bestCombo = 0
  private perfects = 0
  private missed = 0
  private timeLeft = GAME_SECONDS
  private started = false
  private finished = false
  private beatTimer: Phaser.Time.TimerEvent | null = null
  private beat = 0
  private laneTop = 150
  private beatLineY = 210
  private pace = 1
  private scoreText!: Phaser.GameObjects.Text
  private comboText!: Phaser.GameObjects.Text
  private timeText!: Phaser.GameObjects.Text
  private vibeBar!: Phaser.GameObjects.Rectangle
  private beatLine!: Phaser.GameObjects.Graphics
  private overlay: Phaser.GameObjects.Container | null = null
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'BeatBubblesScene' })
  }

  create() {
    const { width, portrait } = stage(this)
    this.laneTop = portrait ? 262 : 150
    this.beatLineY = portrait ? 350 : 210
    // The way up is longer on upright screens, so bubbles rise faster there.
    this.pace = portrait ? 1.9 : 1
    this.bubbles = []
    this.laneFlash = []
    this.score = 0
    this.combo = 0
    this.bestCombo = 0
    this.perfects = 0
    this.missed = 0
    this.timeLeft = GAME_SECONDS
    this.started = false
    this.finished = false
    this.beat = 0
    this.beatTimer = null
    this.overlay = null

    drawSky(this, SKIES.neon, { hills: false })
    this.laneX = LANES.map((_, index) => width / 2 + (index - 1.5) * (LANE_W + 14))
    this.createLanes()
    this.createHud(width)
    createBackPill(this, 'Play Zone', () => this.leave())

    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })

    this.showIntro()
    enableTapSparkles(this)
    this.cameras.main.fadeIn(240)
  }

  private createLanes() {
    const { height, portrait } = stage(this)
    const laneHeight = height - 40 - this.laneTop
    const middle = this.laneTop + laneHeight / 2
    LANES.forEach((lane, index) => {
      const x = this.laneX[index]
      const g = this.add.graphics()
      g.fillStyle(0x000000, 0.22)
      g.fillRoundedRect(x - LANE_W / 2, this.laneTop, LANE_W, laneHeight, 30)
      g.lineStyle(3, lane.color, 0.7)
      g.strokeRoundedRect(x - LANE_W / 2, this.laneTop, LANE_W, laneHeight, 30)

      const flash = this.add.rectangle(x, middle, LANE_W - 8, laneHeight - 8, lane.color, 0)
      this.laneFlash.push(flash)

      // Big tappable lane key at the bottom.
      const keyG = this.add.graphics()
      keyG.fillStyle(lane.color, 0.9)
      keyG.fillCircle(x, height - 78, 34)
      keyG.lineStyle(4, 0xFFFFFF, 0.9)
      keyG.strokeCircle(x, height - 78, 34)
      this.add.text(x, height - 78, lane.key, textStyle(28, '#FFFFFF')).setOrigin(0.5)

      const hit = this.add.rectangle(x, middle, LANE_W, laneHeight, 0xFFFFFF, 0.001)
        .setInteractive({ useHandCursor: true })
      hit.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.tapLane(index, pointer.worldY))
    })

    // Glowing beat line that pulses with the music.
    const left = this.laneX[0] - LANE_W / 2 - 10
    const right = this.laneX[3] + LANE_W / 2 + 10
    this.beatLine = this.add.graphics()
    this.beatLine.fillStyle(0xFFFFFF, 0.12)
    this.beatLine.fillRoundedRect(left, this.beatLineY - PERFECT_RANGE, right - left, PERFECT_RANGE * 2, 20)
    this.beatLine.lineStyle(6, 0xFFFFFF, 0.9)
    this.beatLine.lineBetween(left, this.beatLineY, right, this.beatLineY)
    if (!portrait) this.add.text(right + 12, this.beatLineY, 'Beat\nline', textStyle(16, '#FDE68A')).setOrigin(0, 0.5)
  }

  private createHud(width: number) {
    const { portrait } = stage(this)
    this.add.text(width / 2, portrait ? 130 : 42, 'Beat Bubbles 🎧', { ...textStyle(44, '#FFFFFF'), stroke: '#F472B6', strokeThickness: 6 }).setOrigin(0.5)
    this.scoreText = this.add.text(width - 40, 34, '', textStyle(26, '#FDE68A')).setOrigin(1, 0.5)
    this.comboText = this.add.text(width - 40, 68, '', textStyle(20, '#67E8F9')).setOrigin(1, 0.5)
    this.timeText = this.add.text(width / 2, portrait ? 182 : 92, '', textStyle(portrait ? 28 : 22, '#FFFFFF')).setOrigin(0.5)

    // Vibe meter fills up with your combo.
    const meterX = portrait ? 435 : width - 230
    const meterY = portrait ? 228 : 112
    this.add.text(meterX - 100, meterY, 'Vibe meter', textStyle(16, '#FFFFFF')).setOrigin(0, 0.5)
    this.add.rectangle(meterX, meterY, 190, 16, 0xFFFFFF, 0.2).setOrigin(0, 0.5)
    this.vibeBar = this.add.rectangle(meterX, meterY, 0, 16, 0xF472B6, 1).setOrigin(0, 0.5)
    this.refreshHud()
  }

  private refreshHud() {
    this.scoreText.setText(`Score ${this.score}`)
    this.comboText.setText(this.combo >= 2 ? `Combo x${this.combo}` : '')
    this.timeText.setText(`⏱ ${Math.ceil(this.timeLeft)}s`)
    const fill = Math.min(1, this.combo / 15)
    this.tweens.add({ targets: this.vibeBar, width: 190 * fill, duration: 150 })
    this.vibeBar.setFillStyle(fill >= 1 ? 0xFACC15 : 0xF472B6)
  }

  private showIntro() {
    inputManager.setControlProfile(CONTROL_PROFILES.beatStart)
    const { width, height } = stage(this)
    const layer = this.add.container(width / 2, height / 2).setDepth(80)
    const dim = this.add.rectangle(0, 0, COVER, COVER, 0x1E0B3B, 0.6)
    const panel = this.add.graphics()
    panel.fillStyle(0xFFFFFF, 1)
    panel.fillRoundedRect(-320, -190, 640, 330, 36)
    panel.lineStyle(6, 0xF472B6, 1)
    panel.strokeRoundedRect(-320, -190, 640, 330, 36)
    const title = this.add.text(0, -140, 'How to play 🎵', textStyle(38, '#8B5CF6')).setOrigin(0.5)
    const body = this.add.text(0, -40,
      'Bubbles float up the four lanes.\nTap a bubble (or press ◀ ▼ ▲ ▶) to pop it!\nPop it on the glowing beat line for a ✨ Perfect ✨',
      { ...textStyle(21, '#2B2350', false), align: 'center', lineSpacing: 8 }).setOrigin(0.5)
    layer.add([dim, panel, title, body])
    this.overlay = layer
    const start = createPillButton(this, width / 2, height / 2 + 92, "Let's vibe! 🎧", 0xF472B6, () => this.startGame(), { width: 240, height: 58, size: 24 })
    start.container.setDepth(81)
    layer.add(start.container)
    start.container.setPosition(0, 92)
  }

  private startGame() {
    if (this.started) return
    this.started = true
    this.overlay?.destroy()
    this.overlay = null
    inputManager.setControlProfile(CONTROL_PROFILES.beatPlay)
    audioManager.playEffect('success')
    this.scheduleBeat(640)
    this.time.addEvent({
      delay: 100,
      loop: true,
      callback: () => {
        if (this.finished) return
        this.timeLeft = Math.max(0, this.timeLeft - 0.1)
        this.timeText.setText(`⏱ ${Math.ceil(this.timeLeft)}s`)
        if (this.timeLeft <= 0) this.finish()
      },
    })
  }

  // The beat speeds up gently as the round goes on.
  private scheduleBeat(delay: number) {
    this.beatTimer = this.time.addEvent({
      delay,
      callback: () => {
        if (this.finished) return
        this.onBeat()
        const progress = 1 - this.timeLeft / GAME_SECONDS
        this.scheduleBeat(Math.round(640 - progress * 220))
      },
    })
  }

  private onBeat() {
    this.beat += 1
    this.tweens.add({ targets: this.beatLine, alpha: { from: 1, to: 0.55 }, duration: 180, yoyo: true })
    // Spawn on most beats; sometimes two at once later in the round.
    if (this.beat % 4 === 3 && this.timeLeft > GAME_SECONDS * 0.8) return
    const lanes = Phaser.Utils.Array.Shuffle([0, 1, 2, 3])
    const count = this.timeLeft < GAME_SECONDS * 0.5 && Math.random() < 0.3 ? 2 : 1
    lanes.slice(0, count).forEach((lane) => this.spawnBubble(lane))
  }

  private spawnBubble(lane: number) {
    const { height } = stage(this)
    const x = this.laneX[lane]
    const container = this.add.container(x, height - 150)
    const color = LANES[lane].color
    const g = this.add.graphics()
    g.fillStyle(color, 0.35)
    g.fillCircle(0, 0, 50)
    g.fillStyle(color, 0.9)
    g.fillCircle(0, 0, 42)
    g.fillStyle(0xFFFFFF, 0.55)
    g.fillCircle(-14, -16, 10)
    g.lineStyle(3, 0xFFFFFF, 0.9)
    g.strokeCircle(0, 0, 42)
    const face = this.add.text(0, 2, Phaser.Utils.Array.GetRandom(BUBBLE_EMOJIS), { fontSize: '42px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    container.add([g, face])
    container.setScale(0.2)
    this.tweens.add({ targets: container, scale: 1, duration: 220, ease: 'Back.easeOut' })
    const progress = 1 - this.timeLeft / GAME_SECONDS
    this.bubbles.push({ lane, container, speed: (150 + progress * 110) * this.pace, popped: false })
  }

  update(_time: number, delta: number) {
    if (!this.started || this.finished) return
    const dt = delta / 1000
    for (const bubble of this.bubbles) {
      if (bubble.popped) continue
      bubble.container.y -= bubble.speed * dt
      bubble.container.x = this.laneX[bubble.lane] + Math.sin(bubble.container.y / 40) * 6
      if (bubble.container.y < this.laneTop - 10) this.escape(bubble)
    }
    this.bubbles = this.bubbles.filter((bubble) => !bubble.popped)
  }

  private handleInput(action: GameAction) {
    if (!this.started) {
      if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) this.startGame()
      if (action === GameAction.BACK) this.leave()
      return
    }
    if (this.finished) {
      if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) this.scene.restart()
      if (action === GameAction.BACK) this.leave()
      return
    }
    if (action === GameAction.BACK || action === GameAction.PAUSE) {
      this.leave()
      return
    }
    const lane = LANES.findIndex((entry) => entry.action === action)
    if (lane >= 0) this.tapLane(lane)
  }

  /** Pop the bubble in this lane closest to the tap (or closest to the beat line for keys). */
  private tapLane(lane: number, y?: number) {
    if (!this.started || this.finished) return
    this.tweens.add({ targets: this.laneFlash[lane], fillAlpha: { from: 0.28, to: 0 }, duration: 220 })
    const target = y ?? this.beatLineY
    const candidates = this.bubbles.filter((bubble) => bubble.lane === lane && !bubble.popped)
    if (candidates.length === 0) {
      audioManager.playEffect('tap')
      return
    }
    candidates.sort((a, b) => Math.abs(a.container.y - target) - Math.abs(b.container.y - target))
    const bubble = candidates[0]
    if (y !== undefined && Math.abs(bubble.container.y - y) > 90) {
      audioManager.playEffect('tap')
      return
    }
    this.pop(bubble)
  }

  private pop(bubble: Bubble) {
    bubble.popped = true
    const { x, y } = bubble.container
    const perfect = Math.abs(y - this.beatLineY) <= PERFECT_RANGE
    this.combo += 1
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    const gained = (perfect ? 3 : 1) * (this.combo >= 10 ? 2 : 1)
    this.score += gained
    if (perfect) this.perfects += 1

    audioManager.playEffect(perfect ? 'collect' : 'correct')
    confetti(this, x, y, perfect ? 16 : 8)
    this.tweens.add({
      targets: bubble.container,
      scale: 1.6,
      alpha: 0,
      duration: 180,
      onComplete: () => bubble.container.destroy(),
    })
    popHype(this, x, y - 20, perfect ? Phaser.Utils.Array.GetRandom(PERFECT) : `+${gained}`, perfect ? '#FDE68A' : '#FFFFFF', perfect ? 30 : 26)
    const shout = COMBO_SHOUTS[this.combo]
    if (shout) {
      popHype(this, stage(this).width / 2, stage(this).height * 0.46, shout, '#F472B6', 52)
      audioManager.playEffect('clear')
    }
    this.refreshHud()
  }

  private escape(bubble: Bubble) {
    bubble.popped = true
    this.missed += 1
    if (this.combo >= 5) popHype(this, bubble.container.x, this.laneTop + 20, 'Oops! 😅', '#FFFFFF', 24)
    this.combo = 0
    this.tweens.add({ targets: bubble.container, alpha: 0, scale: 0.4, duration: 200, onComplete: () => bubble.container.destroy() })
    this.refreshHud()
  }

  private finish() {
    if (this.finished) return
    this.finished = true
    this.beatTimer?.remove()
    this.bubbles.forEach((bubble) => bubble.container.destroy())
    this.bubbles = []
    inputManager.setControlProfile(CONTROL_PROFILES.beatResult)
    audioManager.playEffect('success')
    const stars = Math.min(3, Math.floor(this.score / 25))
    if (stars > 0) useGameStore.getState().addStars(stars)
    audioManager.speak(stars >= 2 ? 'That was lit! You are a beat boss!' : 'Nice vibes! Play again to get more stars!')

    const { width, height } = stage(this)
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 150, () => confetti(this, Phaser.Math.Between(150, width - 150), height / 2 + Phaser.Math.Between(-210, 60), 22))
    }
    const layer = this.add.container(width / 2, height / 2).setDepth(80)
    const dim = this.add.rectangle(0, 0, COVER, COVER, 0x1E0B3B, 0.6)
    const panel = this.add.graphics()
    panel.fillStyle(0xFFFFFF, 1)
    panel.fillRoundedRect(-300, -190, 600, 360, 36)
    panel.lineStyle(6, 0x22D3EE, 1)
    panel.strokeRoundedRect(-300, -190, 600, 360, 36)
    const title = this.add.text(0, -135, stars >= 3 ? 'Beat boss! 👑' : stars >= 1 ? 'That was lit! 🔥' : 'Nice vibes! 🎵', textStyle(40, '#8B5CF6')).setOrigin(0.5)
    const starRow = this.add.text(0, -68, '★'.repeat(stars) + '☆'.repeat(3 - stars), { ...textStyle(62, '#FACC15'), stroke: '#2B2350', strokeThickness: 6 }).setOrigin(0.5)
    const detail = this.add.text(0, 6,
      `Score ${this.score} · Best combo ${this.bestCombo}\nPerfects ${this.perfects} · +${stars} stars`,
      { ...textStyle(22, '#6B6390', false), align: 'center' }).setOrigin(0.5)
    layer.add([dim, panel, title, starRow, detail])
    const again = createPillButton(this, -110, 100, 'Play again', 0xF472B6, () => this.scene.restart(), { width: 190 })
    const back = createPillButton(this, 110, 100, 'Play Zone', 0x8B5CF6, () => this.leave(), { width: 190 })
    layer.add([again.container, back.container])
    layer.setScale(0.6).setAlpha(0)
    this.tweens.add({ targets: layer, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' })
    this.overlay = layer
  }

  private leave() {
    this.scene.start('RelaxationHubScene')
  }
}
