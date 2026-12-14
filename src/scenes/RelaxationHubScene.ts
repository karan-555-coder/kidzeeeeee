import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addOrb, addPageTitle, addTag, createGlassCard, createHud, createNeonButton, createTabBar, drawAurora, NEON, neonText, plainText, type GlassCard } from '../ui/genz'
import { enableTapSparkles } from '../ui/theme'

type RelaxationGameKey = 'ThunderFlightScene' | 'WhackAMoleScene' | 'RainbowBlocksScene' | 'TinyRaceScene' | 'VibeMatchScene' | 'BeatBubblesScene'
  | 'NumberMergeScene' | 'WordDetectiveScene' | 'MathDashScene' | 'ColourSortScene'
type Category = 'all' | 'maths' | 'words' | 'arcade' | 'chill'

interface GameInfo {
  key: RelaxationGameKey
  icon: string
  name: string
  description: string
  skill: string
  color: number
  category: Exclude<Category, 'all'>
  trending?: boolean
}

const GAMES: GameInfo[] = [
  { key: 'MathDashScene', icon: '🏃', name: 'Math Dash', description: 'Run through the gate with the right answer and grow your crew!', skill: '➕ Adding · ➖ Taking away', color: NEON.hotPink, category: 'maths', trending: true },
  { key: 'NumberMergeScene', icon: '🔢', name: 'Number Merge', description: 'Slide and join numbers. 2+2=4… can you reach 64?', skill: '✖️ Doubling · ➕ Adding', color: NEON.violet, category: 'maths', trending: true },
  { key: 'WordDetectiveScene', icon: '🕵️', name: 'Word Detective', description: 'Spell the picture word using colour clues.', skill: '🔤 Spelling · Phonics', color: 0x14B8A6, category: 'words', trending: true },
  { key: 'ColourSortScene', icon: '🎨', name: 'Colour Sort', description: 'Sort the balls into tubes and learn colour names.', skill: '🌈 Colours · 🧠 Logic', color: NEON.orange, category: 'chill', trending: true },
  { key: 'VibeMatchScene', icon: '✨', name: 'Vibe Match', description: 'Flip cards and find the emoji pairs.', skill: '🧠 Memory', color: NEON.pink, category: 'chill' },
  { key: 'BeatBubblesScene', icon: '🎧', name: 'Beat Bubbles', description: 'Pop neon bubbles on the beat.', skill: '🎵 Rhythm', color: 0x6366F1, category: 'arcade' },
  { key: 'ThunderFlightScene', icon: '⚡', name: 'Thunder Flight', description: 'Zap the sky and grab power-ups.', skill: '🎯 Focus', color: 0x3B82F6, category: 'arcade' },
  { key: 'WhackAMoleScene', icon: '🐹', name: 'Whack-a-Mole', description: 'Tap moles, catch the gold ones.', skill: '⚡ Reflexes', color: 0x22C55E, category: 'arcade' },
  { key: 'RainbowBlocksScene', icon: '🧱', name: 'Rainbow Blocks', description: 'Turn and drop to make rainbow rows.', skill: '🧩 Shapes', color: 0xF59E0B, category: 'chill' },
  { key: 'TinyRaceScene', icon: '🛺', name: 'Rickshaw Race', description: 'Zoom, collect coins, dodge traffic.', skill: '🏁 Speed', color: 0xF97316, category: 'arcade' },
]

const CATEGORIES: Array<{ key: Category; label: string }> = [
  { key: 'all', label: '✨ All' },
  { key: 'maths', label: '🧮 Maths' },
  { key: 'words', label: '🔤 Words' },
  { key: 'arcade', label: '🕹️ Arcade' },
  { key: 'chill', label: '😌 Chill' },
]

const GRID_COLUMNS = 4
const GRID_LEFT = 432
const CARD_W = 190
const CARD_H = 122
const GAP_X = 16
const GAP_Y = 14
const GRID_TOP = 200

export class RelaxationHubScene extends Phaser.Scene {
  private category: Category = 'all'
  private gridCards: Array<{ card: GlassCard; game: GameInfo }> = []
  private heroCard!: GlassCard
  private featured!: GameInfo
  private chips: Array<{ key: Category; draw: (active: boolean) => void }> = []
  private gridLayer: Phaser.GameObjects.Container | null = null
  private selected = 0 // 0 = hero, 1.. = grid card index + 1
  private leaving = false
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'RelaxationHubScene' })
  }

  create() {
    inputManager.setControlProfile(CONTROL_PROFILES.navigation)
    this.category = 'all'
    this.gridCards = []
    this.chips = []
    this.gridLayer = null
    this.selected = 0
    this.leaving = false
    const trending = GAMES.filter((g) => g.trending)
    this.featured = trending[new Date().getDate() % trending.length]

    drawAurora(this, [NEON.pink, NEON.violet, NEON.cyan])
    createHud(this)
    addPageTitle(this, 'Play Zone 🎮', 'Games that make your brain go brrr 🧠')
    this.createChips()
    this.createHero()
    this.buildGrid()
    createTabBar(this, 'play', () => this.release())
    enableTapSparkles(this)

    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.release())
    this.updateSelection(0, true)
    this.cameras.main.fadeIn(260, 18, 8, 43)
  }

  private release() {
    inputManager.setControlProfile(null)
    this.cleanupInput?.()
    this.cleanupInput = null
  }

  private createChips() {
    let x = 560
    CATEGORIES.forEach((cat) => {
      const label = this.add.text(0, 0, cat.label, plainText(17)).setOrigin(0.5).setDepth(1)
      const w = label.width + 34
      const cx = x + w / 2
      label.setPosition(cx, 128)
      const g = this.add.graphics()
      const draw = (active: boolean) => {
        g.clear()
        if (active) {
          g.fillStyle(NEON.pink, 0.3)
          g.fillRoundedRect(cx - w / 2 - 4, 104, w + 8, 48, 24)
          g.fillStyle(NEON.pink, 1)
        } else {
          g.fillStyle(0xFFFFFF, 0.1)
        }
        g.fillRoundedRect(cx - w / 2, 108, w, 40, 20)
        g.lineStyle(2, active ? 0xFFFFFF : NEON.violet, active ? 0.8 : 0.6)
        g.strokeRoundedRect(cx - w / 2, 108, w, 40, 20)
        label.setColor(active ? '#FFFFFF' : '#D8CCFF')
      }
      draw(cat.key === this.category)
      const hit = this.add.rectangle(cx, 128, w, 44, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true }).setDepth(2)
      hit.on('pointerdown', () => this.setCategory(cat.key))
      this.chips.push({ key: cat.key, draw })
      x += w + 12
    })
  }

  private setCategory(category: Category) {
    if (category === this.category) return
    this.category = category
    audioManager.playEffect('move')
    this.chips.forEach((chip) => chip.draw(chip.key === category))
    this.buildGrid()
    this.updateSelection(this.gridCards.length > 0 ? 1 : 0, true)
  }

  private createHero() {
    const game = this.featured
    const w = 360
    const h = 404
    const x = 44 + w / 2
    const y = GRID_TOP + h / 2 - 2
    this.heroCard = createGlassCard(this, x, y, w, h, game.color, () => this.startGame(game.key), 30)
    const c = this.heroCard.container
    addTag(this, c, -w / 2 + 92, -h / 2 + 30, '🔥 Game of the day', NEON.hotPink)
    const orb = addOrb(this, c, 0, -78, 68, game.color, game.icon)
    this.tweens.add({ targets: orb, y: orb.y - 10, angle: { from: -8, to: 8 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    c.add(this.add.text(0, 28, game.name, neonText(36, '#FFFFFF', game.color)).setOrigin(0.5))
    c.add(this.add.text(0, 76, game.description, { ...plainText(17, '#E4DBFF', false), align: 'center', wordWrap: { width: 300 } }).setOrigin(0.5))
    addTag(this, c, 0, 122, game.skill, 0xFFFFFF, '#2B0F57')
    const play = createNeonButton(this, 0, 168, 'Play now ▶', NEON.hotPink, () => this.startGame(game.key), 220, 50)
    c.add(play.container)
    c.setScale(0.6).setAlpha(0)
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 420, ease: 'Back.easeOut' })
  }

  private buildGrid() {
    this.gridLayer?.destroy()
    this.gridLayer = this.add.container(0, 0)
    this.gridCards = []
    const games = GAMES.filter((g) => this.category === 'all' || g.category === this.category)
    games.forEach((game, index) => {
      const col = index % GRID_COLUMNS
      const row = Math.floor(index / GRID_COLUMNS)
      const x = GRID_LEFT + col * (CARD_W + GAP_X) + CARD_W / 2
      const y = GRID_TOP + row * (CARD_H + GAP_Y) + CARD_H / 2
      const card = createGlassCard(this, x, y, CARD_W, CARD_H, game.color, () => {
        this.updateSelection(index + 1)
        this.startGame(game.key)
      }, 22)
      const c = card.container
      const orb = addOrb(this, c, 0, -20, 27, game.color, game.icon)
      c.add(this.add.text(0, 37, game.name, plainText(18)).setOrigin(0.5))
      if (game.trending) addTag(this, c, -CARD_W / 2 + 40, -CARD_H / 2 + 20, '🔥 HOT', NEON.hotPink)
      card.hit.on('pointerover', () => this.tweens.add({ targets: orb, angle: 14, scale: 1.2, duration: 140 }))
      card.hit.on('pointerout', () => this.tweens.add({ targets: orb, angle: 0, scale: 1, duration: 140 }))
      this.gridLayer?.add(c)
      c.setScale(0)
      this.tweens.add({ targets: c, scale: 1, delay: index * 45, duration: 320, ease: 'Back.easeOut' })
      this.gridCards.push({ card, game })
    })
  }

  private handleInput(action: GameAction) {
    if (action === GameAction.BACK) return this.goTo('AdventureMapScene')
    if (action === GameAction.CONFIRM) {
      const game = this.selected === 0 ? this.featured : this.gridCards[this.selected - 1]?.game
      if (game) this.startGame(game.key)
      return
    }
    if (action === GameAction.OPTION_1) return this.setCategory('all')
    if (action === GameAction.OPTION_2) return this.setCategory('maths')
    if (action === GameAction.OPTION_3) return this.setCategory('words')
    if (action === GameAction.OPTION_4) return this.setCategory('arcade')

    const count = this.gridCards.length
    if (this.selected === 0) {
      if (action === GameAction.RIGHT && count > 0) this.updateSelection(1)
      return
    }
    const index = this.selected - 1
    const col = index % GRID_COLUMNS
    if (action === GameAction.LEFT) this.updateSelection(col === 0 ? 0 : this.selected - 1)
    if (action === GameAction.RIGHT && index + 1 < count) this.updateSelection(this.selected + 1)
    if (action === GameAction.UP && index - GRID_COLUMNS >= 0) this.updateSelection(this.selected - GRID_COLUMNS)
    if (action === GameAction.DOWN && index + GRID_COLUMNS < count) this.updateSelection(this.selected + GRID_COLUMNS)
  }

  private updateSelection(selected: number, silent = false) {
    if (!silent && selected !== this.selected) audioManager.playEffect('move')
    this.selected = selected
    this.heroCard.setSelected(selected === 0)
    this.gridCards.forEach(({ card }, i) => card.setSelected(i + 1 === selected))
  }

  private startGame(key: RelaxationGameKey) {
    this.goTo(key)
  }

  private goTo(key: string) {
    if (this.leaving) return
    this.leaving = true
    this.release()
    this.cameras.main.fadeOut(180, 18, 8, 43)
    this.time.delayedCall(190, () => this.scene.start(key))
  }
}
