import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addStatChip, setupGameScreen, showResultPanel } from '../ui/gameKit'
import { confetti, popHype, SKIES, textStyle } from '../ui/theme'

// Word Detective: a colour-clue word puzzle for kids.
// Look at the picture, spell the 4-letter word. Green = right spot, yellow = in the word, grey = not in it.

const WORDS: Array<{ word: string; emoji: string }> = [
  { word: 'LION', emoji: '🦁' }, { word: 'FISH', emoji: '🐟' }, { word: 'BOOK', emoji: '📚' }, { word: 'CAKE', emoji: '🎂' },
  { word: 'BIRD', emoji: '🐦' }, { word: 'KITE', emoji: '🪁' }, { word: 'MILK', emoji: '🥛' }, { word: 'STAR', emoji: '⭐' },
  { word: 'TREE', emoji: '🌳' }, { word: 'FROG', emoji: '🐸' }, { word: 'BOAT', emoji: '⛵' }, { word: 'BELL', emoji: '🔔' },
  { word: 'DRUM', emoji: '🥁' }, { word: 'DUCK', emoji: '🦆' }, { word: 'MOON', emoji: '🌙' }, { word: 'RAIN', emoji: '🌧️' },
  { word: 'ROSE', emoji: '🌹' }, { word: 'SHIP', emoji: '🚢' }, { word: 'SOCK', emoji: '🧦' }, { word: 'GOAT', emoji: '🐐' },
  { word: 'BEAR', emoji: '🐻' }, { word: 'CORN', emoji: '🌽' }, { word: 'NEST', emoji: '🪺' }, { word: 'RICE', emoji: '🍚' },
  { word: 'BALL', emoji: '⚽' }, { word: 'CART', emoji: '🛒' }, { word: 'DOOR', emoji: '🚪' }, { word: 'HAND', emoji: '✋' },
]
const ROUNDS = 3
const TRIES = 6
const LETTERS = 4
const CELL = 54
const CELL_GAP = 7
const KEY_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', '<ZXCVBNM>']
const COLORS = { green: 0x22C55E, yellow: 0xF59E0B, grey: 0x8A84A8, empty: 0xFFFFFF }
type Mark = 'green' | 'yellow' | 'grey'

export class WordDetectiveScene extends Phaser.Scene {
  private words: Array<{ word: string; emoji: string }> = []
  private round = 0
  private solved = 0
  private row = 0
  private current = ''
  private busy = false
  private finished = false
  private cells: Array<Array<{ bg: Phaser.GameObjects.Graphics; text: Phaser.GameObjects.Text; x: number; y: number }>> = []
  private keys = new Map<string, { bg: Phaser.GameObjects.Graphics; w: number; x: number; y: number; mark?: Mark }>()
  private clue!: Phaser.GameObjects.Text
  private roundText!: Phaser.GameObjects.Text
  private solvedText!: Phaser.GameObjects.Text
  private boardLayer: Phaser.GameObjects.Container | null = null
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'WordDetectiveScene' })
  }

  create() {
    this.words = Phaser.Utils.Array.Shuffle([...WORDS]).slice(0, ROUNDS)
    this.round = 0
    this.solved = 0
    this.finished = false
    this.keys = new Map()

    setupGameScreen(this, SKIES.mint, 'Word Detective 🕵️', 'Look at the picture and spell the word! 🟩 right spot · 🟨 in the word', () => this.leave())
    this.createCluePanel()
    this.createKeyboard()
    this.startRound()

    inputManager.setControlProfile(CONTROL_PROFILES.wordPlay)
    this.cleanupInput = inputManager.onInput((action) => {
      if (action === GameAction.BACK) return this.leave()
      if (this.finished) {
        if (action === GameAction.CONFIRM) this.scene.restart()
        return
      }
      if (action === GameAction.CONFIRM) this.submit()
    })
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (this.finished) return
      if (event.key === 'Backspace') this.typeKey('<')
      else if (/^[a-zA-Z]$/.test(event.key)) this.typeKey(event.key.toUpperCase())
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })
    this.cameras.main.fadeIn(220)
  }

  private createCluePanel() {
    const x = 175
    const g = this.add.graphics()
    g.fillStyle(0x2B2350, 0.18)
    g.fillRoundedRect(x - 120, 140, 240, 260, 32)
    g.fillStyle(0xFFFFFF, 1)
    g.fillRoundedRect(x - 120, 132, 240, 260, 32)
    g.lineStyle(5, 0x14B8A6, 1)
    g.strokeRoundedRect(x - 120, 132, 240, 260, 32)
    this.add.text(x, 162, 'Picture clue', textStyle(22, '#14B8A6')).setOrigin(0.5)
    this.clue = this.add.text(x, 270, '', { fontSize: '120px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    this.tweens.add({ targets: this.clue, scale: { from: 0.95, to: 1.05 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    const hear = this.add.text(x, 365, '🔊 Hear it', textStyle(20, '#8B5CF6')).setOrigin(0.5).setInteractive({ useHandCursor: true })
    hear.on('pointerdown', () => audioManager.speak(this.words[this.round]?.word.toLowerCase() ?? ''))

    this.roundText = addStatChip(this, this.scale.width - 170, 170, '', 0xFFF4C2)
    this.solvedText = addStatChip(this, this.scale.width - 170, 232, '')
    this.add.text(this.scale.width - 170, 330, 'Type on the\nkeyboard or tap\nthe letters below', { ...textStyle(18, '#FFFFFF'), align: 'center' }).setOrigin(0.5)
  }

  private startRound() {
    this.row = 0
    this.current = ''
    this.busy = false
    this.boardLayer?.destroy()
    this.boardLayer = this.add.container(0, 0)
    this.cells = []
    const { width } = this.scale
    const boardW = LETTERS * CELL + (LETTERS - 1) * CELL_GAP
    const startX = width / 2 - boardW / 2 + CELL / 2
    for (let r = 0; r < TRIES; r++) {
      const rowCells = []
      for (let c = 0; c < LETTERS; c++) {
        const x = startX + c * (CELL + CELL_GAP)
        const y = 140 + r * (CELL + CELL_GAP)
        const bg = this.add.graphics()
        const text = this.add.text(x, y + 1, '', textStyle(32, '#2B2350')).setOrigin(0.5)
        this.boardLayer.add([bg, text])
        rowCells.push({ bg, text, x, y })
        this.paintCell(bg, x, y, 'empty', false)
      }
      this.cells.push(rowCells)
    }
    this.keys.forEach((key, letter) => {
      key.mark = undefined
      this.paintKey(letter)
    })
    const item = this.words[this.round]
    this.clue.setText(item.emoji)
    this.roundText.setText(`Word ${this.round + 1} of ${ROUNDS}`)
    this.solvedText.setText(`Solved: ${this.solved} 🏅`)
    audioManager.speak(`Can you spell this word?`)
  }

  private paintCell(g: Phaser.GameObjects.Graphics, x: number, y: number, state: Mark | 'empty', active: boolean) {
    g.clear()
    const color = state === 'empty' ? COLORS.empty : COLORS[state]
    g.fillStyle(0x2B2350, 0.16)
    g.fillRoundedRect(x - CELL / 2, y - CELL / 2 + 5, CELL, CELL, 14)
    g.fillStyle(color, 1)
    g.fillRoundedRect(x - CELL / 2, y - CELL / 2, CELL, CELL, 14)
    g.lineStyle(active ? 4 : 3, active ? 0x8B5CF6 : state === 'empty' ? 0xD6D0EE : 0xFFFFFF, 1)
    g.strokeRoundedRect(x - CELL / 2, y - CELL / 2, CELL, CELL, 14)
  }

  private createKeyboard() {
    const { width } = this.scale
    const keyW = 50
    const keyH = 46
    const gap = 6
    KEY_ROWS.forEach((rowKeys, rowIndex) => {
      const widths = [...rowKeys].map((k) => (k === '<' || k === '>' ? 80 : keyW))
      const total = widths.reduce((a, b) => a + b, 0) + gap * (rowKeys.length - 1)
      let x = width / 2 - total / 2
      const y = 532 + rowIndex * (keyH + gap)
      ;[...rowKeys].forEach((letter, i) => {
        const w = widths[i]
        const cx = x + w / 2
        const bg = this.add.graphics()
        const label = letter === '<' ? '⌫' : letter === '>' ? 'Go ✓' : letter
        this.add.text(cx, y + 1, label, textStyle(letter === '>' ? 20 : 22, '#FFFFFF')).setOrigin(0.5).setDepth(2)
        const hit = this.add.rectangle(cx, y, w, keyH, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true }).setDepth(3)
        hit.on('pointerdown', () => {
          this.tweens.add({ targets: bg, alpha: 0.6, duration: 60, yoyo: true })
          if (letter === '>') this.submit()
          else this.typeKey(letter)
        })
        this.keys.set(letter, { bg, w, x: cx, y })
        this.paintKey(letter)
        x += w + gap
      })
    })
  }

  private paintKey(letter: string) {
    const key = this.keys.get(letter)
    if (!key) return
    const base = letter === '>' ? 0x22C55E : letter === '<' ? 0xF43F5E : 0x6D5BD0
    const color = key.mark ? COLORS[key.mark] : base
    key.bg.clear()
    key.bg.fillStyle(0x2B2350, 0.25)
    key.bg.fillRoundedRect(key.x - key.w / 2, key.y - 23 + 4, key.w, 46, 12)
    key.bg.fillStyle(color, 1)
    key.bg.fillRoundedRect(key.x - key.w / 2, key.y - 23, key.w, 46, 12)
    key.bg.fillStyle(0xFFFFFF, 0.22)
    key.bg.fillRoundedRect(key.x - key.w / 2 + 6, key.y - 20, key.w - 12, 10, 5)
  }

  private typeKey(letter: string) {
    if (this.busy || this.finished) return
    if (letter === '>') return this.submit()
    if (letter === '<') {
      this.current = this.current.slice(0, -1)
      audioManager.playEffect('move')
    } else if (this.current.length < LETTERS) {
      this.current += letter
      audioManager.playEffect('tap')
      const cell = this.cells[this.row][this.current.length - 1]
      this.tweens.add({ targets: cell.text, scale: { from: 1.4, to: 1 }, duration: 160 })
    }
    this.cells[this.row].forEach((cell, i) => {
      cell.text.setText(this.current[i] ?? '')
      this.paintCell(cell.bg, cell.x, cell.y, 'empty', i === this.current.length)
    })
  }

  private evaluate(guess: string, answer: string): Mark[] {
    const marks: Mark[] = Array(LETTERS).fill('grey')
    const remaining: Record<string, number> = {}
    for (let i = 0; i < LETTERS; i++) {
      if (guess[i] === answer[i]) marks[i] = 'green'
      else remaining[answer[i]] = (remaining[answer[i]] ?? 0) + 1
    }
    for (let i = 0; i < LETTERS; i++) {
      if (marks[i] === 'green') continue
      if ((remaining[guess[i]] ?? 0) > 0) {
        marks[i] = 'yellow'
        remaining[guess[i]]--
      }
    }
    return marks
  }

  private submit() {
    if (this.busy || this.finished) return
    if (this.current.length < LETTERS) {
      audioManager.playEffect('wrong')
      popHype(this, this.scale.width / 2, 330, `Need ${LETTERS} letters!`, '#FFFFFF', 32)
      this.tweens.add({ targets: this.cells[this.row].map((c) => c.text), x: '+=8', duration: 50, yoyo: true, repeat: 3 })
      return
    }
    this.busy = true
    const answer = this.words[this.round].word
    const guess = this.current
    const marks = this.evaluate(guess, answer)
    const rank: Record<Mark, number> = { grey: 0, yellow: 1, green: 2 }
    this.cells[this.row].forEach((cell, i) => {
      this.time.delayedCall(i * 180, () => {
        this.tweens.add({
          targets: [cell.text],
          scaleY: 0,
          duration: 90,
          yoyo: true,
          onYoyo: () => {
            this.paintCell(cell.bg, cell.x, cell.y, marks[i], false)
            cell.text.setColor('#FFFFFF')
          },
        })
        audioManager.playEffect(marks[i] === 'green' ? 'collect' : marks[i] === 'yellow' ? 'tap' : 'move')
        const key = this.keys.get(guess[i])
        if (key && (!key.mark || rank[marks[i]] > rank[key.mark])) {
          key.mark = marks[i]
          this.paintKey(guess[i])
        }
      })
    })
    this.time.delayedCall(LETTERS * 180 + 250, () => {
      if (guess === answer) return this.roundWon()
      this.row++
      this.current = ''
      if (this.row >= TRIES) return this.roundLost()
      const greens = marks.filter((m) => m === 'green').length
      popHype(this, this.scale.width / 2, 330, greens >= 2 ? 'So close! 👀' : 'Keep going! 🔍', '#FFFFFF', 32)
      this.busy = false
    })
  }

  private roundWon() {
    this.solved++
    const item = this.words[this.round]
    confetti(this, this.scale.width / 2, 300, 26)
    popHype(this, this.scale.width / 2, 320, `${item.emoji} ${item.word}! Super speller!`, '#FFFFFF', 38)
    audioManager.speak(`${item.word.split('').join(', ')}. ${item.word.toLowerCase()}! Well done!`)
    this.nextRound()
  }

  private roundLost() {
    const item = this.words[this.round]
    popHype(this, this.scale.width / 2, 320, `It was ${item.word} ${item.emoji}`, '#FFFFFF', 36)
    audioManager.speak(`The word was ${item.word.toLowerCase()}. ${item.word.split('').join(', ')}.`)
    this.nextRound()
  }

  private nextRound() {
    this.solvedText.setText(`Solved: ${this.solved} 🏅`)
    this.time.delayedCall(2600, () => {
      this.round++
      if (this.round >= ROUNDS) this.finish()
      else this.startRound()
    })
  }

  private finish() {
    this.finished = true
    showResultPanel(this, {
      stars: this.solved,
      title: this.solved === ROUNDS ? 'Super Word Detective! 🕵️' : 'Nice detective work! 🔍',
      detail: `You spelled ${this.solved} of ${ROUNDS} words`,
      color: 0x14B8A6,
      speech: this.solved === ROUNDS ? 'Amazing! You solved every word!' : 'Good job! Keep practising your spelling!',
      resultProfile: CONTROL_PROFILES.learnResult,
      onExit: () => this.leave(),
    })
  }

  private leave() {
    this.scene.start('RelaxationHubScene')
  }
}
