import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addStatChip, setupGameScreen, showResultPanel } from '../ui/gameKit'
import { confetti, createBackPill, createPillButton, enableTapSparkles, popHype, SKIES, textStyle } from '../ui/theme'
import { onStage, stage } from '../ui/stage'

// Game Maker: children build their own little game by choosing pictures, then play it.
// Everything is chosen from fixed lists, so it works offline and nothing unsafe can be typed in.

interface Choice {
  emoji: string
  name: string
}

const KINDS: Choice[] = [{ emoji: '🧺', name: 'Catch game' }, { emoji: '✈️', name: 'Flying game' }]
const HEROES: Choice[] = [
  { emoji: '🦄', name: 'Unicorn' }, { emoji: '🐲', name: 'Dragon' }, { emoji: '🤖', name: 'Robot' },
  { emoji: '🐱', name: 'Kitty' }, { emoji: '🦖', name: 'Dinosaur' }, { emoji: '👸', name: 'Princess' },
]
const WORLDS: Array<Choice & { top: number; bottom: number; decor: string[] }> = [
  { emoji: '🚀', name: 'Space', top: 0x1E1B4B, bottom: 0x7C3AED, decor: ['⭐', '🪐', '✨', '🌙'] },
  { emoji: '🌊', name: 'Ocean', top: 0x0EA5E9, bottom: 0x1E3A8A, decor: ['🐠', '🐚', '🐙', '🐬'] },
  { emoji: '🍭', name: 'Candy land', top: 0xF9A8D4, bottom: 0xFDE68A, decor: ['🍭', '🍬', '☁️', '🍩'] },
  { emoji: '🌴', name: 'Jungle', top: 0x86EFAC, bottom: 0x15803D, decor: ['🌴', '🌿', '🌺', '🍃'] },
]
const GOODIES: Choice[] = [
  { emoji: '🍕', name: 'Pizza' }, { emoji: '🍓', name: 'Strawberries' }, { emoji: '💎', name: 'Gems' },
  { emoji: '🧁', name: 'Cupcakes' }, { emoji: '🎈', name: 'Balloons' }, { emoji: '🍌', name: 'Bananas' },
]
const TROUBLES: Choice[] = [
  { emoji: '🌵', name: 'Cactus' }, { emoji: '🧦', name: 'Stinky socks' }, { emoji: '👻', name: 'Silly ghosts' }, { emoji: '🥦', name: 'Broccoli' },
]
const ROWS = [
  { key: 'kind', label: 'Game', choices: KINDS },
  { key: 'hero', label: 'Hero', choices: HEROES },
  { key: 'world', label: 'Place', choices: WORLDS },
  { key: 'goodie', label: 'Catch', choices: GOODIES },
  { key: 'trouble', label: 'Dodge', choices: TROUBLES },
] as const

type Design = Record<typeof ROWS[number]['key'], number>

const STORAGE_KEY = 'tara-vibes-my-game'
const GOAL = 12
const HERO_SPEED = 640

function randomDesign(): Design {
  return Object.fromEntries(ROWS.map(({ key, choices }) => [key, Phaser.Math.Between(0, choices.length - 1)])) as Design
}

function loadDesign(): Design {
  const design: Design = { kind: 0, hero: 0, world: 0, goodie: 0, trouble: 0 }
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Design> | null
    for (const { key, choices } of ROWS) {
      const value = saved?.[key]
      if (typeof value === 'number' && choices[value]) design[key] = value
    }
  } catch {
    // Storage may be blocked or damaged. The starter game still works.
  }
  return design
}

function saveDesign(design: Design) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(design))
  } catch {
    // The game still works for this visit.
  }
}

function emojiStyle(size: number): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontSize: `${size}px`, fontFamily: 'sans-serif' }
}

interface FallingItem {
  sprite: Phaser.GameObjects.Text
  good: boolean
  speed: number
}

export class GameMakerScene extends Phaser.Scene {
  private design!: Design
  private nextMode: 'build' | 'play' = 'build'
  private mode: 'build' | 'play' = 'build'
  private cleanupInput: (() => void) | null = null

  // Building
  private row = 0
  private options: Phaser.GameObjects.Container[][] = []
  private rings!: Phaser.GameObjects.Graphics
  private preview: Phaser.GameObjects.Container | null = null

  // Playing
  private hero!: Phaser.GameObjects.Text
  private goal = { x: 640, y: 590 }
  private top = 60
  private items: FallingItem[] = []
  private caught = 0
  private oops = 0
  private finished = false
  private dizzyUntil = 0
  private scoreText!: Phaser.GameObjects.Text

  constructor() {
    super({ key: 'GameMakerScene' })
  }

  create() {
    this.mode = this.nextMode
    this.nextMode = 'build'
    this.design = loadDesign()
    this.preview = null
    if (this.mode === 'build') this.createBuilder()
    else this.createGame()

    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })
    this.cameras.main.fadeIn(220)
  }

  /** The design is already saved, so only a game being played would lose anything. */
  carryOver(): unknown {
    return this.mode === 'build' ? this.design : null
  }

  private pickFor(key: 'kind' | 'hero' | 'goodie' | 'trouble') {
    return ROWS.find((row) => row.key === key)!.choices[this.design[key]]
  }

  // ---------- Building ----------

  private createBuilder() {
    this.row = 0
    setupGameScreen(this, SKIES.candy, 'Game Maker 🛠️', 'Pick the pictures, then play YOUR game!', () => this.scene.start('RelaxationHubScene'))
    inputManager.setControlProfile(CONTROL_PROFILES.makerBuild)

    const { portrait } = stage(this)
    const panel = this.add.graphics()
    ROWS.forEach((_, r) => {
      panel.fillStyle(0xFFFFFF, 0.55)
      panel.fillRoundedRect(portrait ? 20 : 40, this.rowY(r) - 48, portrait ? 680 : 760, 96, 30)
    })
    this.rings = this.add.graphics()
    this.options = ROWS.map(({ label, choices }, r) => {
      const y = this.rowY(r)
      this.add.text(portrait ? 78 : 118, y, label, textStyle(30)).setOrigin(0.5)
      return choices.map((choice, i) => {
        const x = this.optionX(i)
        const text = this.add.text(0, 2, choice.emoji, emojiStyle(50)).setOrigin(0.5)
        const hit = this.add.circle(0, 0, 46, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
        hit.on('pointerdown', () => {
          this.row = r
          this.choose(r, i)
        })
        return this.add.container(x, y, [text, hit])
      })
    })
    createPillButton(this, portrait ? 210 : 932, portrait ? 1195 : 600, '🎲 Mix', 0xA855F7, () => {
      this.design = randomDesign()
      saveDesign(this.design)
      audioManager.playEffect('rotate')
      this.refreshBuilder()
    }, { width: portrait ? 230 : 180, height: portrait ? 90 : 76, size: 30 })
    createPillButton(this, portrait ? 480 : 1138, portrait ? 1195 : 600, '▶ Play!', 0x22C55E, () => this.startGame(), { width: portrait ? 260 : 200, height: portrait ? 90 : 76, size: 32 })
    this.refreshBuilder()
    audioManager.speak('Make your own game! Pick the pictures, then press play.')
  }

  private optionX(index: number) {
    return stage(this).portrait ? 180 + index * 93 : 250 + index * 98
  }

  private rowY(row: number) {
    return stage(this).portrait ? 656 + row * 108 : 168 + row * 108
  }

  private choose(row: number, index: number) {
    const { key, choices } = ROWS[row]
    this.design = { ...this.design, [key]: index }
    saveDesign(this.design)
    audioManager.playEffect('tap')
    audioManager.speak(choices[index].name)
    this.tweens.add({ targets: this.options[row][index], scale: { from: 1.35, to: 1 }, duration: 240, ease: 'Back.easeOut' })
    this.refreshBuilder()
  }

  private refreshBuilder() {
    this.rings.clear()
    ROWS.forEach(({ key }, r) => {
      const x = this.optionX(this.design[key])
      const y = this.rowY(r)
      this.rings.fillStyle(0xFFFFFF, 1)
      this.rings.fillCircle(x, y, 44)
      this.rings.lineStyle(6, r === this.row ? 0xFF4F9A : 0xA855F7, 1)
      this.rings.strokeCircle(x, y, 44)
    })
    this.drawPreview()
  }

  private drawPreview() {
    if (this.preview) {
      this.tweens.killTweensOf(this.preview.getAll())
      this.preview.destroy()
    }
    const world = WORLDS[this.design.world]
    const g = this.add.graphics()
    g.fillStyle(0xFFFFFF, 1)
    g.fillRoundedRect(-206, -206, 412, 412, 40)
    g.fillStyle(world.bottom, 1)
    g.fillRoundedRect(-194, -194, 388, 388, 32)
    g.fillStyle(world.top, 1)
    g.fillRoundedRect(-194, -194, 388, 230, { tl: 32, tr: 32, bl: 0, br: 0 })
    const add = (x: number, y: number, emoji: string, size: number) => this.add.text(x, y, emoji, emojiStyle(size)).setOrigin(0.5)
    const decor = world.decor.map((emoji, i) => add(-140 + i * 92, -150 + (i % 2) * 30, emoji, 34).setAlpha(0.8))
    const flying = this.design.kind === 1
    const hero = flying ? add(-110, 20, this.pickFor('hero').emoji, 96) : add(0, 130, this.pickFor('hero').emoji, 96)
    const goodies = [0, 1, 2].map((i) => (flying ? add(20 + i * 62, -50 + i * 58, this.pickFor('goodie').emoji, 48) : add(-110 + i * 110, -50 + (i % 2) * 46, this.pickFor('goodie').emoji, 48)))
    const trouble = flying ? add(120, 140, this.pickFor('trouble').emoji, 48) : add(140, 40, this.pickFor('trouble').emoji, 48)
    const { portrait } = stage(this)
    this.preview = this.add.container(portrait ? 360 : 1035, portrait ? 396 : 330, [g, ...decor, ...goodies, trouble, hero]).setScale(portrait ? 0.88 : 1)
    this.tweens.add({ targets: [...goodies, trouble], y: '+=14', duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    this.tweens.add({ targets: hero, angle: { from: -7, to: 7 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
  }

  private startGame() {
    this.nextMode = 'play'
    this.scene.restart()
  }

  // ---------- Playing ----------

  private createGame() {
    const flying = this.design.kind === 1
    this.items = []
    this.caught = 0
    this.oops = 0
    this.finished = false
    this.dizzyUntil = 0
    const { width, height, top, portrait } = stage(this)
    this.top = top
    this.goal = flying ? { x: portrait ? 130 : 260, y: height / 2 + 20 } : { x: width / 2, y: height - (portrait ? 190 : 120) }
    inputManager.setControlProfile(CONTROL_PROFILES.makerPlay)

    this.drawWorld()
    createBackPill(this, 'Change it', () => this.leaveGame())
    enableTapSparkles(this)
    this.scoreText = addStatChip(this, stage(this).width - 120, 50, '', 0xFFF4C2)
    this.updateScore()
    this.hero = this.add.text(this.goal.x, this.goal.y, this.pickFor('hero').emoji, emojiStyle(120)).setOrigin(0.5).setDepth(10)

    const follow = (pointer: Phaser.Input.Pointer) => {
      // The top strip holds the back button and the score.
      if (pointer.worldY < 90) return
      this.goal.x = Phaser.Math.Clamp(pointer.worldX, 70, width - 70)
      if (flying) this.goal.y = Phaser.Math.Clamp(pointer.worldY, 150, height - 70)
    }
    this.input.on('pointerdown', follow)
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (pointer.isDown || !pointer.wasTouch) follow(pointer)
    })
    this.time.addEvent({ delay: 800, startAt: 400, loop: true, callback: () => this.spawnItem() })

    const goodies = this.pickFor('goodie').name.toLowerCase()
    popHype(this, width / 2, height * 0.45, `Get the ${this.pickFor('goodie').emoji}  Dodge the ${this.pickFor('trouble').emoji}`, '#FFFFFF', 50)
    audioManager.speak(`Go ${this.pickFor('hero').name}! Get the ${goodies}!`)
  }

  private drawWorld() {
    const { left, top, right, bottom } = stage(this)
    const world = WORLDS[this.design.world]
    const sky = this.add.graphics().setDepth(-20)
    onStage(this, (area) => {
      sky.clear()
      sky.fillGradientStyle(world.top, world.top, world.bottom, world.bottom, 1)
      sky.fillRect(area.left, area.top, area.fullWidth, area.fullHeight)
    })
    for (let i = 0; i < 14; i++) {
      const decor = this.add.text(Phaser.Math.Between(left + 30, right - 30), Phaser.Math.Between(top + 110, bottom - 40), world.decor[i % world.decor.length], emojiStyle(Phaser.Math.Between(26, 54)))
        .setOrigin(0.5).setAlpha(0.35).setDepth(-10)
      this.tweens.add({ targets: decor, y: decor.y + 22, angle: 12, duration: Phaser.Math.Between(1500, 2800), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    }
  }

  private spawnItem() {
    if (this.finished) return
    const good = Math.random() > 0.28
    const emoji = this.pickFor(good ? 'goodie' : 'trouble').emoji
    const flying = this.design.kind === 1
    const { width, height, right, portrait } = stage(this)
    const x = flying ? right + 60 : Phaser.Math.Between(90, width - 90)
    const y = flying ? Phaser.Math.Between(170, height - 80) : this.top + 60
    const sprite = this.add.text(x, y, emoji, emojiStyle(78)).setOrigin(0.5).setDepth(5)
    this.items.push({ sprite, good, speed: Phaser.Math.Between(190, 260) * (portrait && !flying ? 1.5 : 1) })
  }

  update(time: number, delta: number) {
    if (this.mode !== 'play' || this.finished) return
    const seconds = Math.min(delta, 50) / 1000
    const flying = this.design.kind === 1
    const { height, left, bottom } = stage(this)
    const direction = inputManager.getDirection()
    this.goal.x = Phaser.Math.Clamp(this.goal.x + direction.x * HERO_SPEED * seconds, 70, stage(this).width - 70)
    if (flying) this.goal.y = Phaser.Math.Clamp(this.goal.y + direction.y * HERO_SPEED * seconds, 150, height - 70)
    const ease = 1 - Math.exp(-12 * seconds)
    this.hero.x = Phaser.Math.Linear(this.hero.x, this.goal.x, ease)
    this.hero.y = Phaser.Math.Linear(this.hero.y, this.goal.y, ease) + Math.sin(time / 180) * 0.6

    this.items = this.items.filter((item) => {
      const { sprite } = item
      if (flying) sprite.x -= item.speed * seconds
      else sprite.y += item.speed * seconds
      sprite.angle = Math.sin(time / 300 + sprite.x) * 10
      const touching = Phaser.Math.Distance.BetweenPoints(sprite, this.hero) < (item.good ? 100 : 72)
      if (touching && (item.good || time > this.dizzyUntil)) {
        if (item.good) this.collect(sprite)
        else this.bump(time)
        sprite.destroy()
        return false
      }
      if (sprite.x < left - 70 || sprite.y > bottom + 70) {
        sprite.destroy()
        return false
      }
      return true
    })
  }

  private collect(sprite: Phaser.GameObjects.Text) {
    if (this.finished) return
    this.caught++
    this.updateScore()
    audioManager.playEffect('collect')
    confetti(this, sprite.x, sprite.y, 8)
    this.tweens.add({ targets: this.hero, scale: { from: 1.25, to: 1 }, duration: 200, ease: 'Back.easeOut' })
    if (this.caught >= GOAL) this.win()
  }

  /** Bumping into trouble is only a joke: the hero spins and the game goes on. */
  private bump(time: number) {
    this.oops++
    this.dizzyUntil = time + 1200
    audioManager.playEffect('wrong')
    popHype(this, this.hero.x, this.hero.y - 100, 'Oopsie! 😵', '#FFFFFF', 38)
    this.tweens.add({ targets: this.hero, angle: 360, duration: 600, onComplete: () => this.hero.setAngle(0) })
  }

  private updateScore() {
    this.scoreText.setText(`${this.pickFor('goodie').emoji} ${this.caught} / ${GOAL}`)
  }

  private win() {
    this.finished = true
    this.nextMode = 'play'
    this.items.forEach(({ sprite }) => sprite.destroy())
    this.items = []
    showResultPanel(this, {
      stars: this.oops <= 2 ? 3 : 2,
      title: 'You made a game! 🛠️',
      detail: `${this.pickFor('hero').name} got all the ${this.pickFor('goodie').name.toLowerCase()}`,
      color: 0xA855F7,
      speech: 'Wow! You made your very own game!',
      resultProfile: CONTROL_PROFILES.learnResult,
      onExit: () => this.leaveGame(),
      exitLabel: 'Change it',
    })
  }

  private leaveGame() {
    this.nextMode = 'build'
    audioManager.stop()
    this.scene.restart()
  }

  // ---------- Keyboard and gamepad ----------

  private handleInput(action: GameAction) {
    if (this.mode === 'play') {
      if (action === GameAction.BACK) this.leaveGame()
      else if (action === GameAction.CONFIRM && this.finished) this.startGame()
      return
    }
    if (action === GameAction.BACK) this.scene.start('RelaxationHubScene')
    else if (action === GameAction.CONFIRM) this.startGame()
    else if (action === GameAction.UP || action === GameAction.DOWN) {
      this.row = (this.row + (action === GameAction.UP ? ROWS.length - 1 : 1)) % ROWS.length
      audioManager.playEffect('move')
      this.refreshBuilder()
    } else if (action === GameAction.LEFT || action === GameAction.RIGHT) {
      const { key, choices } = ROWS[this.row]
      this.choose(this.row, (this.design[key] + (action === GameAction.LEFT ? choices.length - 1 : 1)) % choices.length)
    }
  }
}
