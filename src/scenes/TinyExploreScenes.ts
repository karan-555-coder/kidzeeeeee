import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { LETTER_CARDS, NUMBER_WORDS, TRACE_LETTERS, TRACE_NUMBERS, TRACE_SHAPES, type TraceStroke } from '../config/earlyLearning'
import { GameAction } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { stage } from '../ui/stage'
import { confetti, createPillButton, popHype, SKIES, textStyle } from '../ui/theme'
import { TINY_COLORS, TinyGameScene } from './TinyGameScene'

type Deck = 'letters' | 'numbers'

function emojiStyle(size: number): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontSize: `${size}px`, fontFamily: 'sans-serif' }
}

// ---------- ABC Party: tap any letter or number to meet it ----------

interface PartyCard {
  label: string
  big: string
  word: string
  picture: string
  speech: string
}

const PARTY_DECKS: Record<Deck, { cards: PartyCard[]; columns: number }> = {
  letters: {
    columns: 7,
    cards: LETTER_CARDS.map(({ letter, word, emoji, phrase }) => ({
      label: letter,
      big: `${letter} ${letter.toLowerCase()}`,
      word,
      picture: emoji,
      speech: `${letter}. ${phrase}.`,
    })),
  },
  numbers: {
    columns: 5,
    cards: NUMBER_WORDS.slice(1).map((word, i) => ({
      label: `${i + 1}`,
      big: `${i + 1}`,
      word,
      // Rows of five make the amount easy to see.
      picture: Array.from({ length: Math.ceil((i + 1) / 5) }, (_, row) => '⭐'.repeat(Math.min(5, i + 1 - row * 5))).join('\n'),
      speech: word,
    })),
  },
}

export class TinyPartyScene extends TinyGameScene {
  private deck: Deck = 'letters'
  private opened = new Set<string>()
  private cardLayer!: Phaser.GameObjects.Container

  constructor() {
    super({ key: 'TinyPartyScene' })
  }

  create() {
    this.deck = 'letters'
    this.setup({
      title: 'ABC Party 🎉',
      sky: SKIES.candy,
      color: 0x8B5CF6,
      rounds: 0,
      resultTitle: 'Party star! 🎉',
      resultDetail: 'You met every single one',
    })
  }

  protected beginRound() {
    const { cards, columns } = PARTY_DECKS[this.deck]
    this.columns = columns
    this.opened = new Set()
    this.setPrompt(this.deck === 'letters' ? 'Tap a letter!' : 'Tap a number!')

    const { portrait } = stage(this)
    const middle = portrait ? 360 : 392
    cards.forEach((card, i) => {
      const x = middle + ((i % columns) - (columns - 1) / 2) * 102
      const y = (portrait ? 765 : 225) + Math.floor(i / columns) * 102
      const target = this.addBubble(x, y, 43, card.label, TINY_COLORS[i % TINY_COLORS.length], () => {
        if (!this.opened.has(card.label)) {
          this.opened.add(card.label)
          target.container.add(this.add.text(30, -30, '⭐', emojiStyle(26)).setOrigin(0.5))
        }
        this.tweens.add({ targets: target.container, scale: { from: 1.25, to: 1 }, duration: 260, ease: 'Back.easeOut' })
        this.showCard(card, TINY_COLORS[i % TINY_COLORS.length])
        if (this.opened.size === cards.length) {
          this.busy = true
          this.time.delayedCall(2400, () => this.finish())
        }
      }, 46)
    })

    this.addDeckButton(middle - 102, 'A B C', 'letters')
    this.addDeckButton(middle + 102, '1 2 3', 'numbers')
    this.cardLayer = portrait ? this.add.container(360, 484).setScale(0.92) : this.add.container(1010, 410)
    this.layer.add(this.cardLayer)
    this.showCard(cards[0], TINY_COLORS[0], true)
  }

  private addDeckButton(x: number, label: string, deck: Deck) {
    const press = () => {
      if (this.busy || this.finished || deck === this.deck) return
      this.deck = deck
      this.clearLayer()
      this.beginRound()
    }
    const { container } = createPillButton(this, x, stage(this).portrait ? 1200 : 650, label, deck === this.deck ? 0xFF4F9A : 0x9CA3AF, press, { width: 180, height: 60, size: 28 })
    this.layer.add(container)
    this.targets.push({ container, radius: 60, enabled: true, press })
  }

  private showCard(card: PartyCard, color: number, silent = false) {
    this.cardLayer.removeAll(true)
    const g = this.add.graphics()
    g.fillStyle(0x2B2350, 0.2)
    g.fillRoundedRect(-210, -222, 420, 470, 44)
    g.fillStyle(0xFFFFFF, 1)
    g.fillRoundedRect(-210, -232, 420, 470, 44)
    g.lineStyle(8, color, 1)
    g.strokeRoundedRect(-210, -232, 420, 470, 44)
    const colorHex = `#${color.toString(16).padStart(6, '0')}`
    this.cardLayer.add([
      g,
      this.add.text(0, -140, card.big, textStyle(124, colorHex)).setOrigin(0.5),
      this.add.text(0, 40, card.picture, { ...emojiStyle(this.deck === 'letters' ? 150 : 44), align: 'center' }).setOrigin(0.5),
      this.add.text(0, 185, card.word, textStyle(48)).setOrigin(0.5),
    ])
    if (silent) return
    audioManager.playEffect('tap')
    audioManager.speak(card.speech)
    this.tweens.add({ targets: this.cardLayer, scale: stage(this).portrait ? { from: 0.8, to: 0.92 } : { from: 0.85, to: 1 }, duration: 280, ease: 'Back.easeOut' })
  }
}

// ---------- Trace It: drag the star along each stroke ----------

const TRACE_SESSION = 5
const WIDE_BOX = { x: 490, y: 235, w: 300, h: 370 }
const UPRIGHT_BOX = { x: 170, y: 350, w: 380, h: 470 }
const POINT_GAP = 12
const REACH = 46
const LOOK_AHEAD = 4

// Remembered while the app is open, so a child carries on from the last letter instead of always starting at A.
const nextToTrace: Record<Deck, number> = { letters: 0, numbers: 0 }

function toScreenPoints(stroke: TraceStroke, box: typeof WIDE_BOX) {
  const corners = stroke.map(([x, y]) => new Phaser.Math.Vector2(box.x + (x / 100) * box.w, box.y + (y / 100) * box.h))
  const points = [corners[0]]
  for (let i = 1; i < corners.length; i++) {
    const steps = Math.max(1, Math.round(corners[i - 1].distance(corners[i]) / POINT_GAP))
    for (let s = 1; s <= steps; s++) points.push(corners[i - 1].clone().lerp(corners[i], s / steps))
  }
  return points
}

export class TinyTraceScene extends TinyGameScene {
  private deck: Deck = 'letters'
  private strokes: Phaser.Math.Vector2[][] = []
  private strokeIndex = 0
  private lineSize = 1
  private pointIndex = 0
  private lastPointer: Phaser.Math.Vector2 | null = null
  private ink!: Phaser.GameObjects.Graphics
  private star!: Phaser.GameObjects.Text

  constructor() {
    super({ key: 'TinyTraceScene' })
  }

  create() {
    this.deck = 'letters'
    this.setup({
      title: 'Trace It ✏️',
      sky: SKIES.mint,
      color: 0x14B8A6,
      rounds: TRACE_SESSION,
      resultTitle: 'Writing star! ✏️',
      resultDetail: `You traced ${TRACE_SESSION} shapes`,
      controls: CONTROL_PROFILES.tracePlay,
    })
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      this.lastPointer = new Phaser.Math.Vector2(pointer.worldX, pointer.worldY)
      this.follow(this.lastPointer)
    })
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.handleDrag(pointer))
    this.input.on('pointerup', () => { this.lastPointer = null })
  }

  private get characters() {
    return this.deck === 'letters' ? TRACE_LETTERS : TRACE_NUMBERS
  }

  private get character() {
    return this.characters[nextToTrace[this.deck]]
  }

  protected beginRound() {
    const { character } = this
    const isLetter = this.deck === 'letters'
    const { portrait } = stage(this)
    const box = portrait ? UPRIGHT_BOX : WIDE_BOX
    this.lineSize = portrait ? 1.25 : 1
    this.strokes = TRACE_SHAPES[character].map((stroke) => toScreenPoints(stroke, box))
    this.strokeIndex = 0
    this.pointIndex = 0
    this.lastPointer = null
    this.setPrompt(`Trace the ${isLetter ? 'letter' : 'number'}  ${character}`, `Trace the ${isLetter ? 'letter' : 'number'} ${character}. Drag the star!`)

    const paper = this.add.graphics()
    paper.fillStyle(0x2B2350, 0.18)
    const sheet = { x: box.x - 80, y: box.y - 61, w: box.w + 160, h: box.h + 120 }
    paper.fillRoundedRect(sheet.x, sheet.y + 8, sheet.w, sheet.h, 44)
    paper.fillStyle(0xFFFFFF, 1)
    paper.fillRoundedRect(sheet.x, sheet.y, sheet.w, sheet.h, 44)
    this.strokes.forEach((points) => this.drawLine(paper, points, 50 * this.lineSize, 0xE5E7EB))
    this.strokes.forEach((points) => points.forEach((point, i) => {
      if (i % 2 === 0) paper.fillStyle(0x9CA3AF, 1).fillCircle(point.x, point.y, 3)
    }))
    this.ink = this.add.graphics()
    this.star = this.add.text(0, 0, '⭐', emojiStyle(56 * this.lineSize)).setOrigin(0.5)
    this.layer.add([paper, this.ink, this.star])
    this.tweens.add({ targets: this.star, scale: { from: 0.9, to: 1.2 }, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })

    this.addPictureClue(character, isLetter)
    this.addStepButton(portrait ? 85 : 110, portrait ? 1110 : 470, '◀', -1)
    this.addStepButton(portrait ? 635 : 310, portrait ? 1110 : 470, '▶', 1)
    this.addDeckButton(portrait ? 240 : 210, portrait ? 945 : 230, 'A B C', 'letters')
    this.addDeckButton(portrait ? 480 : 210, portrait ? 945 : 310, '1 2 3', 'numbers')
    this.redraw()
  }

  private addPictureClue(character: string, isLetter: boolean) {
    const card = LETTER_CARDS.find(({ letter }) => letter === character)
    const picture = isLetter ? card?.emoji ?? '' : character
    const word = isLetter ? card?.word ?? '' : NUMBER_WORDS[Number(character)]
    const { portrait } = stage(this)
    const x = portrait ? 360 : 1070
    const y = portrait ? 1080 : 370
    this.layer.add([
      this.add.text(x, y, picture, isLetter ? emojiStyle(portrait ? 120 : 170) : textStyle(portrait ? 120 : 200, '#FFFFFF')).setOrigin(0.5),
      this.add.text(x, y + (portrait ? 98 : 150), word, { ...textStyle(50, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 8 }).setOrigin(0.5),
    ])
  }

  private addStepButton(x: number, y: number, label: string, step: number) {
    this.addBubble(x, y, 54, label, 0x8B5CF6, () => this.stepCharacter(step), 46)
  }

  private addDeckButton(x: number, y: number, label: string, deck: Deck) {
    const { container } = createPillButton(this, x, y, label, deck === this.deck ? 0xFF4F9A : 0x9CA3AF, () => {
      if (this.busy || this.finished || deck === this.deck) return
      this.deck = deck
      this.restartRound()
    }, { width: 220, height: 62, size: 28 })
    this.layer.add(container)
  }

  private stepCharacter(step: number) {
    const count = this.characters.length
    nextToTrace[this.deck] = (nextToTrace[this.deck] + step + count) % count
    audioManager.playEffect('move')
    this.restartRound()
  }

  private restartRound() {
    this.clearLayer()
    this.beginRound()
  }

  private drawLine(g: Phaser.GameObjects.Graphics, points: Phaser.Math.Vector2[], size: number, color: number) {
    g.lineStyle(size, color, 1)
    if (points.length > 1) g.strokePoints(points)
    g.fillStyle(color, 1)
    // Circles on every point round off the ends and corners.
    points.forEach((point) => g.fillCircle(point.x, point.y, size / 2))
  }

  private redraw() {
    this.ink.clear()
    this.strokes.forEach((points, i) => {
      if (i > this.strokeIndex) return
      const done = i < this.strokeIndex ? points : points.slice(0, this.pointIndex + 1)
      this.drawLine(this.ink, done, 38 * this.lineSize, TINY_COLORS[i % TINY_COLORS.length])
    })
    const current = this.strokes[this.strokeIndex]?.[this.pointIndex]
    if (current) this.star.setPosition(current.x, current.y)
  }

  private handleDrag(pointer: Phaser.Input.Pointer) {
    if (!pointer.isDown || !this.lastPointer) return
    // Fill in between move events so a quick swipe still follows the line.
    const to = new Phaser.Math.Vector2(pointer.worldX, pointer.worldY)
    const from = this.lastPointer
    const steps = Math.max(1, Math.ceil(from.distance(to) / POINT_GAP))
    for (let i = 1; i <= steps; i++) this.follow(from.clone().lerp(to, i / steps))
    this.lastPointer = to
  }

  /** Moves the star forward when the finger is near the next few points of the stroke. */
  private follow(position: Phaser.Math.Vector2) {
    if (this.busy || this.finished) return
    const points = this.strokes[this.strokeIndex]
    const furthest = Math.min(points.length - 1, this.pointIndex + LOOK_AHEAD)
    for (let i = furthest; i > this.pointIndex; i--) {
      if (points[i].distance(position) <= REACH) return this.advanceTo(i)
    }
  }

  private advanceTo(index: number) {
    const points = this.strokes[this.strokeIndex]
    this.pointIndex = Math.min(index, points.length - 1)
    if (this.pointIndex === points.length - 1) {
      this.strokeIndex++
      this.pointIndex = 0
      audioManager.playEffect('collect')
    }
    this.redraw()
    if (this.strokeIndex === this.strokes.length) this.celebrate()
  }

  private celebrate() {
    const card = LETTER_CARDS.find(({ letter }) => letter === this.character)
    const speech = card ? `${card.letter}! ${card.phrase}!` : `${NUMBER_WORDS[Number(this.character)]}! Great writing!`
    this.star.setVisible(false)
    audioManager.playEffect('success')
    audioManager.speak(speech)
    const { width, height } = stage(this)
    confetti(this, width / 2, height * 0.5, 34)
    popHype(this, width / 2, height * 0.5, 'Yay! 🎉', '#FFFFFF', 60)
    nextToTrace[this.deck] = (nextToTrace[this.deck] + 1) % this.characters.length
    this.completeRound(2600)
  }

  protected handleAction(action: GameAction) {
    if (this.busy) return
    if (action === GameAction.LEFT) this.stepCharacter(-1)
    else if (action === GameAction.RIGHT) this.stepCharacter(1)
    else if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) this.advanceTo(this.pointIndex + 6)
  }
}
