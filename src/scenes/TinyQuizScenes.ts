import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import {
  COUNT_ROUNDS, COUNTABLES, countTarget, LETTER_CARDS, LETTER_ROUNDS, letterChoices, nameFor, NUMBER_WORDS, numberChoices,
  shuffled, SNACK_ROUNDS, snackProblem, TRAIN_ROUNDS, trainPuzzle, type CountableThing, type LetterCard,
} from '../config/earlyLearning'
import { stage } from '../ui/stage'
import { shade, SKIES, textStyle } from '../ui/theme'
import { TINY_COLORS, TinyGameScene } from './TinyGameScene'

function emojiStyle(size: number): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontSize: `${size}px`, fontFamily: 'sans-serif' }
}

/** Small numbered dot, used to show counting one by one. */
function countBadge(scene: Phaser.Scene, x: number, y: number, value: number) {
  const g = scene.add.graphics()
  g.fillStyle(0xFFFFFF, 1)
  g.fillCircle(0, 0, 21)
  g.fillStyle(0xFF4F9A, 1)
  g.fillCircle(0, 0, 18)
  return scene.add.container(x, y, [g, scene.add.text(0, 1, `${value}`, textStyle(24, '#FFFFFF')).setOrigin(0.5)])
}

// ---------- Count & Pop: touch each thing once, then say how many ----------

export class TinyCountScene extends TinyGameScene {
  private things: CountableThing[] = []

  constructor() {
    super({ key: 'TinyCountScene' })
  }

  create() {
    this.things = shuffled(COUNTABLES)
    this.setup({
      title: 'Count & Pop 🎈',
      sky: SKIES.mint,
      color: 0x22C55E,
      rounds: COUNT_ROUNDS,
      resultTitle: 'Counting star! 🔢',
      resultDetail: 'You counted everything',
    })
  }

  protected beginRound() {
    const thing = this.things[this.round % this.things.length]
    const total = countTarget(this.round)
    let counted = 0
    this.setPrompt(`Tap and count the ${nameFor(thing, total)}!`)

    const { width, portrait } = stage(this)
    const perRow = portrait ? 3 : 5
    const rows = Math.ceil(total / perRow)
    const gap = portrait ? 190 : 160
    const middle = portrait ? 630 : total > 5 ? 365 : 350
    const size = portrait ? 76 : 62
    this.columns = perRow
    for (let i = 0; i < total; i++) {
      const row = Math.floor(i / perRow)
      const inRow = Math.min(perRow, total - row * perRow)
      const x = width / 2 + ((i % perRow) - (inRow - 1) / 2) * (portrait ? 205 : 165)
      const y = middle + (row - (rows - 1) / 2) * gap
      const target = this.addBubble(x, y, size, thing.emoji, 0xFFFFFF, () => {
        target.enabled = false
        counted++
        audioManager.playEffect('collect')
        audioManager.speak(NUMBER_WORDS[counted])
        target.container.add(countBadge(this, size * 0.74, -size * 0.74, counted))
        this.tweens.add({ targets: target.container, scale: { from: 1.3, to: 1 }, duration: 320, ease: 'Back.easeOut' })
        if (counted === total) this.askHowMany(thing, total)
      }, size + 4)
      target.container.setScale(0)
      this.tweens.add({ targets: target.container, scale: 1, delay: i * 70, duration: 300, ease: 'Back.easeOut' })
    }
  }

  private askHowMany(thing: CountableThing, total: number) {
    this.busy = true
    this.time.delayedCall(1000, () => {
      this.busy = false
      this.targets = []
      this.columns = 1
      this.setPrompt(`How many ${thing.many}?`)
      numberChoices(total).forEach((value, i) => {
        this.addChoice(i, `${value}`, TINY_COLORS[i], value === total, () => {
          audioManager.speak(`Yes! ${total} ${nameFor(thing, total)}!`)
          this.completeRound(2400)
        }, () => audioManager.speak(`That is ${value}. Look at the last number you counted.`))
      })
    })
  }
}

// ---------- Letter Balloons: hear a letter, pop its balloon ----------

export class TinyLettersScene extends TinyGameScene {
  private letters: LetterCard[] = []

  constructor() {
    super({ key: 'TinyLettersScene' })
  }

  create() {
    this.letters = shuffled(LETTER_CARDS).slice(0, LETTER_ROUNDS)
    this.setup({
      title: 'Letter Balloons 🅰️',
      sky: SKIES.candy,
      color: 0xFF4F9A,
      rounds: LETTER_ROUNDS,
      resultTitle: 'Alphabet star! 🔤',
      resultDetail: `You found ${LETTER_ROUNDS} letters`,
    })
  }

  protected beginRound() {
    const card = this.letters[this.round]
    this.setPrompt(`Find the letter  ${card.letter}`, `Find the letter ${card.letter}`)
    const choices = letterChoices(card.letter, this.round < 3 ? 3 : 4)
    const { width, bottom, portrait } = stage(this)
    this.columns = portrait ? 2 : 1
    choices.forEach((letter, i) => {
      // Upright: two balloons in each row, with an odd one in the middle.
      const row = portrait ? Math.floor(i / 2) : 0
      const inRow = portrait ? Math.min(2, choices.length - row * 2) : choices.length
      const x = width / 2 + ((portrait ? i % 2 : i) - (inRow - 1) / 2) * (portrait ? 320 : 235)
      const y = portrait ? 490 + row * 400 : 390
      const balloon = this.createBalloon(x, bottom + 130, letter, TINY_COLORS[(i + this.round) % TINY_COLORS.length])
      const target = this.addTarget(balloon, 88, () => this.answer(target, letter === card.letter, () => this.reveal(card, balloon), () => {
        audioManager.speak(`That is ${letter}. Find the letter ${card.letter}.`)
      }))
      this.tweens.add({
        targets: balloon,
        y,
        delay: i * 90,
        duration: 800,
        ease: 'Back.easeOut',
        onComplete: () => this.tweens.add({ targets: balloon, y: y - 25, duration: 1100 + i * 130, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
      })
    })
  }

  private createBalloon(x: number, y: number, letter: string, color: number) {
    const g = this.add.graphics()
    g.lineStyle(3, 0xFFFFFF, 0.9)
    g.lineBetween(0, 110, 0, 220)
    g.fillStyle(shade(color, -0.2), 1)
    g.fillTriangle(0, 92, -16, 118, 16, 118)
    g.fillStyle(color, 1)
    g.fillEllipse(0, 0, 172, 204)
    g.fillStyle(0xFFFFFF, 0.35)
    g.fillEllipse(-36, -52, 40, 58)
    return this.add.container(x, y, [g, this.add.text(0, 0, letter, textStyle(112, '#FFFFFF')).setOrigin(0.5)])
  }

  private reveal(card: LetterCard, balloon: Phaser.GameObjects.Container) {
    this.tweens.killTweensOf(this.targets.map((target) => target.container))
    const others = this.targets.map((target) => target.container).filter((container) => container !== balloon)
    const { width, top, portrait } = stage(this)
    const pictureX = portrait ? width / 2 : 790
    const pictureY = portrait ? 850 : 370
    this.tweens.add({ targets: others, y: top - 260, duration: 600, ease: 'Quad.easeIn' })
    this.tweens.add({ targets: balloon, x: portrait ? width / 2 : 470, y: portrait ? 440 : 380, scale: 1.25, duration: 400, ease: 'Back.easeOut' })
    const emoji = this.add.text(pictureX, pictureY, card.emoji, emojiStyle(portrait ? 230 : 170)).setOrigin(0.5).setScale(0)
    const word = this.add.text(pictureX, pictureY + (portrait ? 190 : 150), card.word, { ...textStyle(portrait ? 72 : 54, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 8 }).setOrigin(0.5)
    this.layer.add([emoji, word])
    this.tweens.add({ targets: emoji, scale: 1, delay: 250, duration: 400, ease: 'Back.easeOut' })
    audioManager.speak(`${card.phrase}!`)
    this.completeRound(3000)
  }
}

// ---------- Snack Math: first adding and taking away, with pictures ----------

export class TinySnackScene extends TinyGameScene {
  private things: CountableThing[] = []

  constructor() {
    super({ key: 'TinySnackScene' })
  }

  create() {
    this.things = shuffled(COUNTABLES.filter((thing) => ['apple', 'cookie', 'strawberry', 'cupcake'].includes(thing.one)))
    this.setup({
      title: 'Snack Math 🍪',
      sky: SKIES.sunny,
      color: 0xF97316,
      rounds: SNACK_ROUNDS,
      resultTitle: 'Math star! ➕',
      resultDetail: 'You added and took away snacks',
    })
  }

  protected beginRound() {
    const thing = this.things[this.round % this.things.length]
    const { a, b, operator, answer } = snackProblem(this.round)
    const adding = operator === '+'
    const { portrait } = stage(this)
    // Wide: plate + plate = box in one line. Upright: the plates on top and the answer box below them.
    const spots = portrait
      ? { plateY: 440, first: 190, second: 530, sign: { x: 360, y: 434 }, equals: { x: 360, y: 640 }, box: { x: 360, y: 800 }, sum: { x: 360, y: 950 } }
      : { plateY: 342, first: 250, second: 630, sign: { x: 440, y: 336 }, equals: { x: 820, y: 336 }, box: { x: 1000, y: 342 }, sum: { x: 640, y: 490 } }
    const left = this.addPlate(spots.first, spots.plateY, a, thing)
    let toCount = left
    if (adding) {
      toCount = [...left, ...this.addPlate(spots.second, spots.plateY, b, thing)]
      this.setPrompt(`${a} and ${b} more. How many?`, `${a} ${nameFor(thing, a)}, and ${b} more. How many altogether?`)
    } else {
      toCount = left.slice(0, a - b)
      this.eatSnacks(left.slice(a - b), spots.second, spots.plateY)
      this.setPrompt(`${a} take away ${b}. How many are left?`, `${a} ${nameFor(thing, a)}. Yum yum! ${b} ${b === 1 ? 'is' : 'are'} gone. How many are left?`)
    }
    this.addSign(spots.sign, adding ? '+' : '−')
    this.addSign(spots.equals, '=')
    const result = this.createAnswerBox(spots.box)
    this.layer.add(this.add.text(spots.sum.x, spots.sum.y, `${a} ${adding ? '+' : '−'} ${b} = ?`, { ...textStyle(portrait ? 60 : 44, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 8 }).setOrigin(0.5))

    numberChoices(answer).forEach((value, i) => {
      this.addChoice(i, `${value}`, TINY_COLORS[i], value === answer, () => {
        result.setText(`${answer}`)
        audioManager.speak(`Yes! ${a} ${adding ? 'plus' : 'take away'} ${b} is ${answer}!`)
        this.completeRound(2800)
      }, () => this.countTogether(toCount))
    })
  }

  private addPlate(x: number, y: number, amount: number, thing: CountableThing) {
    const g = this.add.graphics()
    g.fillStyle(0x2B2350, 0.15)
    g.fillEllipse(x, y + 8, 310, 230)
    g.fillStyle(0xFFFFFF, 1)
    g.fillEllipse(x, y, 310, 230)
    g.lineStyle(5, 0xFFD27A, 1)
    g.strokeEllipse(x, y, 270, 194)
    this.layer.add(g)
    return Array.from({ length: amount }, (_, i) => {
      const row = Math.floor(i / 3)
      const inRow = Math.min(3, amount - row * 3)
      const snack = this.add.text(x + ((i % 3) - (inRow - 1) / 2) * 74, amount > 3 ? y - 37 + row * 76 : y, thing.emoji, emojiStyle(58)).setOrigin(0.5)
      this.layer.add(snack)
      return snack
    })
  }

  /** The hungry friend eats the snacks, leaving faint marks where they were. */
  private eatSnacks(snacks: Phaser.GameObjects.Text[], x: number, y: number) {
    const face = this.add.text(x, y, '😋', emojiStyle(150)).setOrigin(0.5)
    this.layer.add(face)
    snacks.forEach((snack, i) => {
      const ghost = this.add.text(snack.x, snack.y, snack.text, emojiStyle(58)).setOrigin(0.5).setAlpha(0.18)
      this.layer.add(ghost)
      this.layer.bringToTop(snack)
      this.tweens.add({ targets: snack, x, y: y + 23, scale: 0.2, alpha: 0, delay: 1300 + i * 350, duration: 500, ease: 'Quad.easeIn' })
    })
    this.tweens.add({ targets: face, scale: 1.12, delay: 1600, duration: 170, yoyo: true, repeat: snacks.length * 2 })
  }

  private addSign({ x, y }: { x: number; y: number }, sign: string) {
    this.layer.add(this.add.text(x, y, sign, { ...textStyle(96, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 10 }).setOrigin(0.5))
  }

  private createAnswerBox({ x, y }: { x: number; y: number }) {
    const g = this.add.graphics()
    g.fillStyle(0xFFFFFF, 0.9)
    g.fillRoundedRect(x - 85, y - 85, 170, 170, 36)
    g.lineStyle(6, 0xF97316, 1)
    g.strokeRoundedRect(x - 85, y - 85, 170, 170, 36)
    const text = this.add.text(x, y + 2, '?', textStyle(110, '#F97316')).setOrigin(0.5)
    this.layer.add([g, text])
    return text
  }

  /** After a wrong answer, number the snacks one by one so the child can see the total. */
  private countTogether(snacks: Phaser.GameObjects.Text[]) {
    audioManager.speak(`Let's count. ${snacks.map((_, i) => NUMBER_WORDS[i + 1]).join(', ')}.`)
    snacks.forEach((snack, i) => {
      if (snack.getData('counted')) return
      snack.setData('counted', true)
      const badge = countBadge(this, snack.x + 24, snack.y - 24, i + 1).setScale(0)
      this.layer.add(badge)
      this.tweens.add({ targets: badge, scale: 1, delay: 700 + i * 450, duration: 250, ease: 'Back.easeOut' })
    })
  }
}

// ---------- Number Train: find the number that is missing ----------

export class TinyTrainScene extends TinyGameScene {
  constructor() {
    super({ key: 'TinyTrainScene' })
  }

  create() {
    this.setup({
      title: 'Number Train 🚂',
      sky: SKIES.dream,
      color: 0x0EA5E9,
      rounds: TRAIN_ROUNDS,
      resultTitle: 'Train driver! 🚂',
      resultDetail: 'You fixed every number train',
    })
  }

  protected beginRound() {
    const { numbers, missingIndex, answer } = trainPuzzle(this.round)
    this.setPrompt('Which number is missing?')

    const { portrait, left, right } = stage(this)
    // The whole train has to fit across the screen.
    const size = portrait ? 0.655 : 1
    const trainX = portrait ? -42 : 0
    const trainY = portrait ? 340 : 0
    const track = this.add.graphics({ y: portrait ? trainY + 446 * (size - 1) : 0 })
    track.fillStyle(0x8B5E3C, 1)
    for (let x = left - 20; x < right + 30; x += 60) track.fillRoundedRect(x, 452, 34, 16, 5)
    track.fillStyle(0x6B7280, 1)
    track.fillRect(left - 40, 446, right - left + 80, 8)
    this.layer.add(track)

    const train = this.add.container(right + 20, trainY).setScale(size)
    train.add(this.add.text(160, 378, '🚂', emojiStyle(150)).setOrigin(0.5))
    let gapText!: Phaser.GameObjects.Text
    numbers.forEach((value, i) => {
      const x = 335 + i * 178
      const missing = i === missingIndex
      const color = missing ? 0xFFFFFF : TINY_COLORS[i]
      const g = this.add.graphics()
      g.fillStyle(0x2B2350, 1)
      g.fillRect(x - 96, 410, 30, 8)
      g.fillStyle(color, 1)
      g.fillRoundedRect(x - 76, 296, 152, 128, 22)
      g.lineStyle(6, missing ? 0xFACC15 : 0xFFFFFF, 1)
      g.strokeRoundedRect(x - 76, 296, 152, 128, 22)
      for (const wheel of [-42, 42]) {
        g.fillStyle(0x2B2350, 1)
        g.fillCircle(x + wheel, 428, 20)
        g.fillStyle(0xFACC15, 1)
        g.fillCircle(x + wheel, 428, 8)
      }
      const text = this.add.text(x, 360, missing ? '?' : `${value}`, textStyle(84, missing ? '#F59E0B' : '#FFFFFF')).setOrigin(0.5)
      if (missing) gapText = text
      train.add([g, text])
    })
    this.layer.add(train)
    this.tweens.add({ targets: train, x: trainX, duration: 1100, ease: 'Cubic.easeOut' })

    numberChoices(answer).forEach((value, i) => {
      this.addChoice(i, `${value}`, TINY_COLORS[i], value === answer, () => {
        gapText.setText(`${answer}`).setColor('#22C55E')
        audioManager.speak(`${numbers.join(', ')}! Choo choo!`)
        this.tweens.add({ targets: train, x: left - 1300, delay: 2600, duration: 1100, ease: 'Cubic.easeIn' })
        this.completeRound(3800)
      }, () => audioManager.speak(`${numbers.slice(0, missingIndex).join(', ')}. What comes next?`))
    })
  }
}
