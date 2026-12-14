import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { useGameStore } from '../store/gameStore'
import { enableTapSparkles, confetti, createBackPill, createPillButton, drawSky, popHype, SKIES, textStyle } from '../ui/theme'

// Gen Z emoji memory game: flip two cards, find matching pairs.

const EMOJIS = ['🦄', '🍕', '😎', '🌈', '🐼', '🍩', '🚀', '🦋', '🥭', '🦚', '🐯', '🪁', '🍦', '🎧', '🛼', '👑']
const HYPE = ['Slay! 💅', 'No cap! 🧢', 'Big W! 🏆', 'Vibing ✨', 'Iconic! 💖', 'Main character! ⭐', 'Bussin! 😋', 'Lit! 🔥', 'GOAT! 🐐']
const NOPE = ['Nah, try again 😅', 'So close! 🫶', 'Almost! 👀']
const CARD_COLORS = [0xFF4F9A, 0x8B5CF6, 0x14B8A6, 0xFF9F1C, 0x38BDF8, 0xF43F5E]

const COLUMNS = 4
const ROWS = 3
const CARD_W = 150
const CARD_H = 150

interface MemoryCard {
  emoji: string
  container: Phaser.GameObjects.Container
  back: Phaser.GameObjects.Container
  face: Phaser.GameObjects.Container
  ring: Phaser.GameObjects.Graphics
  faceUp: boolean
  matched: boolean
}

export class VibeMatchScene extends Phaser.Scene {
  private cards: MemoryCard[] = []
  private cursor = 0
  private open: MemoryCard[] = []
  private busy = false
  private moves = 0
  private pairsFound = 0
  private elapsed = 0
  private finished = false
  private movesText!: Phaser.GameObjects.Text
  private timeText!: Phaser.GameObjects.Text
  private pairsText!: Phaser.GameObjects.Text
  private resultLayer: Phaser.GameObjects.Container | null = null
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'VibeMatchScene' })
  }

  create() {
    const { width } = this.scale
    this.cards = []
    this.cursor = 0
    this.open = []
    this.busy = false
    this.moves = 0
    this.pairsFound = 0
    this.elapsed = 0
    this.finished = false
    this.resultLayer = null

    drawSky(this, SKIES.candy, { hills: false })
    createBackPill(this, 'Play Zone', () => this.leave())

    this.add.text(width / 2, 44, 'Vibe Match ✨', {
      ...textStyle(46, '#FFFFFF'),
      stroke: '#2B2350',
      strokeThickness: 8,
    }).setOrigin(0.5)
    this.add.text(width / 2, 88, 'Flip two cards and find the matching emoji pairs', {
      ...textStyle(20, '#FFFFFF'),
      shadow: { offsetX: 0, offsetY: 2, color: 'rgba(43,35,80,0.55)', blur: 4, fill: true },
    }).setOrigin(0.5)

    this.createStats(width)
    this.createBoard(width)

    inputManager.setControlProfile(CONTROL_PROFILES.vibePlay)
    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.finished) return
        this.elapsed += 1
        this.refreshStats()
      },
    })
    this.refreshStats()
    this.updateCursor()
    enableTapSparkles(this)
    this.cameras.main.fadeIn(240)
  }

  private createStats(width: number) {
    const chip = (x: number, color: number) => {
      const g = this.add.graphics()
      g.fillStyle(0x2B2350, 0.18)
      g.fillRoundedRect(x - 85, 122, 170, 44, 22)
      g.fillStyle(color, 1)
      g.fillRoundedRect(x - 85, 116, 170, 44, 22)
      return this.add.text(x, 138, '', textStyle(20, '#FFFFFF')).setOrigin(0.5)
    }
    this.pairsText = chip(width / 2 - 200, 0xFF4F9A)
    this.movesText = chip(width / 2, 0x8B5CF6)
    this.timeText = chip(width / 2 + 200, 0x14B8A6)
  }

  private refreshStats() {
    this.pairsText.setText(`💖 Pairs ${this.pairsFound}/${(COLUMNS * ROWS) / 2}`)
    this.movesText.setText(`👆 Moves ${this.moves}`)
    this.timeText.setText(`⏱ ${this.elapsed}s`)
  }

  private createBoard(width: number) {
    const picks = Phaser.Utils.Array.Shuffle([...EMOJIS]).slice(0, (COLUMNS * ROWS) / 2)
    const deck = Phaser.Utils.Array.Shuffle([...picks, ...picks])
    const gap = 26
    const boardW = COLUMNS * CARD_W + (COLUMNS - 1) * gap
    const startX = width / 2 - boardW / 2 + CARD_W / 2
    const startY = 270

    deck.forEach((emoji, index) => {
      const col = index % COLUMNS
      const row = Math.floor(index / COLUMNS)
      const x = startX + col * (CARD_W + gap)
      const y = startY + row * (CARD_H + 22)
      this.cards.push(this.createCard(x, y, emoji, index))
    })
  }

  private createCard(x: number, y: number, emoji: string, index: number): MemoryCard {
    const container = this.add.container(x, y)
    const color = CARD_COLORS[index % CARD_COLORS.length]

    const ring = this.add.graphics()
    ring.lineStyle(7, 0xFFFFFF, 1)
    ring.strokeRoundedRect(-CARD_W / 2 - 9, -CARD_H / 2 - 9, CARD_W + 18, CARD_H + 24, 30)
    ring.lineStyle(4, 0xFACC15, 1)
    ring.strokeRoundedRect(-CARD_W / 2 - 13, -CARD_H / 2 - 13, CARD_W + 26, CARD_H + 32, 32)
    ring.setAlpha(0)

    const back = this.add.container(0, 0)
    const backG = this.add.graphics()
    backG.fillStyle(0x2B2350, 0.2)
    backG.fillRoundedRect(-CARD_W / 2 + 3, -CARD_H / 2 + 10, CARD_W, CARD_H, 24)
    backG.fillStyle(Phaser.Display.Color.ValueToColor(color).darken(18).color, 1)
    backG.fillRoundedRect(-CARD_W / 2, -CARD_H / 2 + 6, CARD_W, CARD_H, 24)
    backG.fillStyle(color, 1)
    backG.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 24)
    backG.fillStyle(0xFFFFFF, 0.18)
    backG.fillCircle(-38, -40, 30)
    backG.fillCircle(42, 44, 22)
    backG.lineStyle(4, 0xFFFFFF, 0.8)
    backG.strokeRoundedRect(-CARD_W / 2 + 10, -CARD_H / 2 + 10, CARD_W - 20, CARD_H - 20, 18)
    back.add([backG, this.add.text(0, 2, '?', textStyle(64, '#FFFFFF')).setOrigin(0.5)])

    const face = this.add.container(0, 0).setVisible(false)
    const faceG = this.add.graphics()
    faceG.fillStyle(0x2B2350, 0.2)
    faceG.fillRoundedRect(-CARD_W / 2 + 3, -CARD_H / 2 + 10, CARD_W, CARD_H, 24)
    faceG.fillStyle(0xE9D5FF, 1)
    faceG.fillRoundedRect(-CARD_W / 2, -CARD_H / 2 + 6, CARD_W, CARD_H, 24)
    faceG.fillStyle(0xFFFFFF, 1)
    faceG.fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 24)
    faceG.lineStyle(4, color, 1)
    faceG.strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 24)
    face.add([faceG, this.add.text(0, 4, emoji, { fontSize: '76px', fontFamily: 'sans-serif' }).setOrigin(0.5)])

    const hit = this.add.rectangle(0, 0, CARD_W, CARD_H + 8, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
    container.add([ring, back, face, hit])

    const card: MemoryCard = { emoji, container, back, face, ring, faceUp: false, matched: false }
    hit.on('pointerdown', () => {
      this.cursor = index
      this.updateCursor()
      this.flip(card)
    })
    hit.on('pointerover', () => { if (!card.faceUp && !this.busy) this.tweens.add({ targets: container, scale: 1.05, duration: 120 }) })
    hit.on('pointerout', () => { if (!this.busy) this.tweens.add({ targets: container, scale: 1, duration: 120 }) })

    // Cards drop in one after another.
    container.setScale(0)
    this.tweens.add({ targets: container, scale: 1, delay: index * 45, duration: 320, ease: 'Back.easeOut' })
    return card
  }

  private handleInput(action: GameAction) {
    if (this.resultLayer) {
      if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) this.scene.restart()
      if (action === GameAction.BACK) this.leave()
      return
    }
    if (action === GameAction.BACK || action === GameAction.PAUSE) {
      this.leave()
      return
    }
    const col = this.cursor % COLUMNS
    const row = Math.floor(this.cursor / COLUMNS)
    if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) {
      this.flip(this.cards[this.cursor])
      return
    }
    if (action === GameAction.LEFT) this.cursor = row * COLUMNS + Phaser.Math.Wrap(col - 1, 0, COLUMNS)
    else if (action === GameAction.RIGHT) this.cursor = row * COLUMNS + Phaser.Math.Wrap(col + 1, 0, COLUMNS)
    else if (action === GameAction.UP) this.cursor = Phaser.Math.Wrap(row - 1, 0, ROWS) * COLUMNS + col
    else if (action === GameAction.DOWN) this.cursor = Phaser.Math.Wrap(row + 1, 0, ROWS) * COLUMNS + col
    else return
    audioManager.playEffect('move')
    this.updateCursor()
  }

  private updateCursor() {
    this.cards.forEach((card, index) => card.ring.setAlpha(index === this.cursor ? 1 : 0))
  }

  private flip(card: MemoryCard) {
    if (this.busy || this.finished || card.faceUp || card.matched) return
    audioManager.playEffect('rotate')
    card.faceUp = true
    this.open.push(card)
    this.turn(card, true)

    if (this.open.length === 2) {
      this.moves += 1
      this.refreshStats()
      this.busy = true
      const [a, b] = this.open
      this.time.delayedCall(520, () => this.resolvePair(a, b))
    }
  }

  private turn(card: MemoryCard, faceUp: boolean) {
    this.tweens.add({
      targets: card.container,
      scaleX: 0,
      duration: 110,
      ease: 'Sine.easeIn',
      onComplete: () => {
        card.back.setVisible(!faceUp)
        card.face.setVisible(faceUp)
        this.tweens.add({ targets: card.container, scaleX: 1, scaleY: 1, duration: 130, ease: 'Back.easeOut' })
      },
    })
  }

  private resolvePair(a: MemoryCard, b: MemoryCard) {
    this.open = []
    if (a.emoji === b.emoji) {
      a.matched = true
      b.matched = true
      this.pairsFound += 1
      this.refreshStats()
      audioManager.playEffect('collect')
      for (const card of [a, b]) {
        this.tweens.add({ targets: card.container, scale: 1.15, duration: 160, yoyo: true, ease: 'Sine.easeOut' })
        confetti(this, card.container.x, card.container.y, 12)
      }
      popHype(this, (a.container.x + b.container.x) / 2, Math.min(a.container.y, b.container.y) - 40, Phaser.Utils.Array.GetRandom(HYPE), '#FACC15')
      this.busy = false
      if (this.pairsFound === (COLUMNS * ROWS) / 2) this.time.delayedCall(500, () => this.finish())
      return
    }

    audioManager.playEffect('wrong')
    for (const card of [a, b]) {
      this.tweens.add({ targets: card.container, x: card.container.x + 8, duration: 50, yoyo: true, repeat: 2 })
    }
    popHype(this, this.scale.width / 2, 200, Phaser.Utils.Array.GetRandom(NOPE), '#FFFFFF', 28)
    this.time.delayedCall(420, () => {
      a.faceUp = false
      b.faceUp = false
      this.turn(a, false)
      this.turn(b, false)
      this.busy = false
    })
  }

  private finish() {
    this.finished = true
    audioManager.playEffect('success')
    const perfectMoves = (COLUMNS * ROWS) / 2
    const stars = this.moves <= perfectMoves + 4 ? 3 : this.moves <= perfectMoves + 8 ? 2 : 1
    useGameStore.getState().addStars(stars)
    audioManager.speak(stars === 3 ? 'Slay! You are a memory superstar!' : 'Great vibes! You found them all!')
    inputManager.setControlProfile(CONTROL_PROFILES.vibeResult)

    const { width, height } = this.scale
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 160, () => confetti(this, Phaser.Math.Between(200, width - 200), Phaser.Math.Between(150, 400), 22))
    }

    const layer = this.add.container(width / 2, height / 2).setDepth(80)
    const dim = this.add.rectangle(0, 0, width, height, 0x2B2350, 0.45)
    const panel = this.add.graphics()
    panel.fillStyle(0x2B2350, 0.25)
    panel.fillRoundedRect(-280, -170, 560, 350, 36)
    panel.fillStyle(0xFFFFFF, 1)
    panel.fillRoundedRect(-280, -180, 560, 350, 36)
    panel.lineStyle(6, 0xFF4F9A, 1)
    panel.strokeRoundedRect(-280, -180, 560, 350, 36)
    const title = this.add.text(0, -120, stars === 3 ? 'Main character energy! ⭐' : 'You ate that! 💅', textStyle(36, '#FF4F9A')).setOrigin(0.5)
    const starRow = this.add.text(0, -55, '★'.repeat(stars) + '☆'.repeat(3 - stars), { ...textStyle(64, '#FACC15'), stroke: '#2B2350', strokeThickness: 6 }).setOrigin(0.5)
    const detail = this.add.text(0, 10, `${this.moves} moves · ${this.elapsed} seconds · +${stars} stars`, textStyle(22, '#6B6390', false)).setOrigin(0.5)
    layer.add([dim, panel, title, starRow, detail])
    layer.setScale(0.6).setAlpha(0)
    this.tweens.add({ targets: layer, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' })
    this.time.delayedCall(300, () => {
      createPillButton(this, width / 2 - 110, height / 2 + 100, 'Play again', 0x8B5CF6, () => this.scene.restart(), { width: 190 }).container.setDepth(81)
      createPillButton(this, width / 2 + 110, height / 2 + 100, 'Play Zone', 0x14B8A6, () => this.leave(), { width: 190 }).container.setDepth(81)
    })
    this.resultLayer = layer
  }

  private leave() {
    this.scene.start('RelaxationHubScene')
  }
}
