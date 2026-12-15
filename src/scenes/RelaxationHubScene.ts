import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addOrb, addPageTitle, addTag, createGlassCard, createHud, createNeonButton, createTabBar, drawAurora, NEON, neonText, plainText, type GlassCard } from '../ui/genz'
import { stage } from '../ui/stage'
import { enableTapSparkles } from '../ui/theme'
import { loadRaceRenderer } from './TinyRaceScene'

type RelaxationGameKey = 'ThunderFlightScene' | 'WhackAMoleScene' | 'RainbowBlocksScene' | 'TinyRaceScene' | 'VibeMatchScene' | 'BeatBubblesScene'
  | 'NumberMergeScene' | 'WordDetectiveScene' | 'MathDashScene' | 'ColorSortScene' | 'GameMakerScene' | 'VibeBandScene' | 'ShapeFitScene'
type Category = 'all' | 'math' | 'words' | 'create' | 'arcade' | 'chill'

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
  { key: 'GameMakerScene', icon: '🛠️', name: 'Game Maker', description: 'Pick a hero, a place and the goodies. Then play YOUR game!', skill: '💡 Creating', color: 0xA855F7, category: 'create', trending: true },
  { key: 'VibeBandScene', icon: '🎹', name: 'Vibe Band', description: 'Tap the boxes and make your own beat.', skill: '🎵 Music making', color: 0xEC4899, category: 'create', trending: true },
  { key: 'ShapeFitScene', icon: '🔷', name: 'Shape Fit', description: 'Drag every shape into its hole.', skill: '🧩 Shapes', color: 0x0EA5E9, category: 'chill' },
  { key: 'MathDashScene', icon: '🏃', name: 'Math Dash', description: 'Run through the gate with the right answer and grow your crew!', skill: '➕ Adding · ➖ Taking away', color: NEON.hotPink, category: 'math', trending: true },
  { key: 'NumberMergeScene', icon: '🔢', name: 'Number Merge', description: 'Slide and join numbers. 2+2=4… can you reach 64?', skill: '✖️ Doubling · ➕ Adding', color: NEON.violet, category: 'math', trending: true },
  { key: 'WordDetectiveScene', icon: '🕵️', name: 'Word Detective', description: 'Spell the picture word using color clues.', skill: '🔤 Spelling · Phonics', color: 0x14B8A6, category: 'words', trending: true },
  { key: 'ColorSortScene', icon: '🎨', name: 'Color Sort', description: 'Sort the balls into tubes and learn color names.', skill: '🌈 Colors · 🧠 Logic', color: NEON.orange, category: 'chill', trending: true },
  { key: 'VibeMatchScene', icon: '✨', name: 'Vibe Match', description: 'Flip cards and find the emoji pairs.', skill: '🧠 Memory', color: NEON.pink, category: 'chill' },
  { key: 'BeatBubblesScene', icon: '🎧', name: 'Beat Bubbles', description: 'Pop neon bubbles on the beat.', skill: '🎵 Rhythm', color: 0x6366F1, category: 'arcade' },
  { key: 'ThunderFlightScene', icon: '⚡', name: 'Thunder Flight', description: 'Zap the sky and grab power-ups.', skill: '🎯 Focus', color: 0x3B82F6, category: 'arcade' },
  { key: 'WhackAMoleScene', icon: '🐹', name: 'Whack-a-Mole', description: 'Tap moles, catch the gold ones.', skill: '⚡ Reflexes', color: 0x22C55E, category: 'arcade' },
  { key: 'RainbowBlocksScene', icon: '🧱', name: 'Rainbow Blocks', description: 'Turn and drop to make rainbow rows.', skill: '🧩 Shapes', color: 0xF59E0B, category: 'chill' },
  { key: 'TinyRaceScene', icon: '🛺', name: 'Rickshaw Race', description: 'Zoom, collect coins, dodge traffic.', skill: '🏁 Speed', color: 0xF97316, category: 'arcade' },
]

const CATEGORIES: Array<{ key: Category; label: string }> = [
  { key: 'all', label: '✨ All' },
  { key: 'math', label: '🧮 Math' },
  { key: 'words', label: '🔤 Words' },
  { key: 'create', label: '🛠️ Create' },
  { key: 'arcade', label: '🕹️ Arcade' },
  { key: 'chill', label: '😌 Chill' },
]

const GAP = 14
const GRID_TOP = 200
const UPRIGHT_HERO_H = 220

export class RelaxationHubScene extends Phaser.Scene {
  private category: Category = 'all'
  private gridCards: Array<{ card: GlassCard; game: GameInfo }> = []
  private heroCard!: GlassCard
  private featured!: GameInfo
  private chips: Array<{ key: Category; draw: (active: boolean) => void }> = []
  private gridLayer: Phaser.GameObjects.Container | null = null
  private selected = 0 // 0 = hero, 1.. = grid card index + 1
  private leaving = false
  private columns = 5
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
    this.columns = stage(this).portrait ? 3 : 5
    const trending = GAMES.filter((g) => g.trending)
    this.featured = trending[new Date().getDate() % trending.length]

    drawAurora(this, [NEON.pink, NEON.violet, NEON.cyan])
    // Fetch the 3D race in the background, so it opens at once when it is picked.
    void loadRaceRenderer().catch(() => undefined)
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
    const { portrait, top } = stage(this)
    const y = portrait ? top + 208 : 128
    let x = portrait ? 18 : 560
    CATEGORIES.forEach((cat) => {
      const label = this.add.text(0, 0, cat.label, plainText(17)).setOrigin(0.5).setDepth(1)
      const w = label.width + (portrait ? 30 : 34)
      const cx = x + w / 2
      label.setPosition(cx, y)
      const g = this.add.graphics()
      const draw = (active: boolean) => {
        g.clear()
        if (active) {
          g.fillStyle(NEON.pink, 0.3)
          g.fillRoundedRect(cx - w / 2 - 4, y - 24, w + 8, 48, 24)
          g.fillStyle(NEON.pink, 1)
        } else {
          g.fillStyle(0xFFFFFF, 0.1)
        }
        g.fillRoundedRect(cx - w / 2, y - 20, w, 40, 20)
        g.lineStyle(2, active ? 0xFFFFFF : NEON.violet, active ? 0.8 : 0.6)
        g.strokeRoundedRect(cx - w / 2, y - 20, w, 40, 20)
        label.setColor(active ? '#FFFFFF' : '#D8CCFF')
      }
      draw(cat.key === this.category)
      const hit = this.add.rectangle(cx, y, w, portrait ? 64 : 44, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true }).setDepth(2)
      hit.on('pointerdown', () => this.setCategory(cat.key))
      this.chips.push({ key: cat.key, draw })
      x += w + (portrait ? 9 : 12)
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
    const { portrait, top } = stage(this)
    const w = portrait ? 660 : 360
    const h = portrait ? UPRIGHT_HERO_H : 404
    const x = portrait ? 360 : 44 + w / 2
    const y = portrait ? top + 252 + h / 2 : GRID_TOP + h / 2 - 2
    // Upright: the picture on the left and the words on the right.
    const textX = portrait ? 110 : 0
    this.heroCard = createGlassCard(this, x, y, w, h, game.color, () => this.startGame(game.key), 30)
    const c = this.heroCard.container
    addTag(this, c, -w / 2 + 92, -h / 2 + 30, '🔥 Game of the day', NEON.hotPink)
    const orb = addOrb(this, c, portrait ? -205 : 0, portrait ? 14 : -78, 68, game.color, game.icon)
    this.tweens.add({ targets: orb, y: orb.y - 10, angle: { from: -8, to: 8 }, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    c.add(this.add.text(textX, portrait ? -62 : 28, game.name, neonText(36, '#FFFFFF', game.color)).setOrigin(0.5))
    c.add(this.add.text(textX, portrait ? -8 : 76, game.description, { ...plainText(portrait ? 19 : 17, '#E4DBFF', false), align: 'center', wordWrap: { width: portrait ? 400 : 300 } }).setOrigin(0.5))
    if (!portrait) addTag(this, c, 0, 122, game.skill, 0xFFFFFF, '#2B0F57')
    const play = createNeonButton(this, textX, portrait ? 66 : 168, 'Play now ▶', NEON.hotPink, () => this.startGame(game.key), 220, 50)
    c.add(play.container)
    c.setScale(0.6).setAlpha(0)
    this.tweens.add({ targets: c, scale: 1, alpha: 1, duration: 420, ease: 'Back.easeOut' })
  }

  private buildGrid() {
    this.gridLayer?.destroy()
    this.gridLayer = this.add.container(0, 0)
    this.gridCards = []
    const games = GAMES.filter((g) => this.category === 'all' || g.category === this.category)
    const { portrait, top, bottom } = stage(this)
    const gridLeft = portrait ? 30 : 432
    const gridTop = portrait ? top + 252 + UPRIGHT_HERO_H + 22 : GRID_TOP
    const rows = Math.ceil(GAMES.length / this.columns)
    const w = portrait ? 210 : 150
    // Every game fits between the featured card and the tab bar.
    const h = portrait ? Math.min(180, (bottom - 118 - gridTop) / rows - GAP) : 122
    games.forEach((game, index) => {
      const col = index % this.columns
      const row = Math.floor(index / this.columns)
      const x = gridLeft + col * (w + (portrait ? 15 : GAP)) + w / 2
      const y = gridTop + row * (h + GAP) + h / 2
      const card = createGlassCard(this, x, y, w, h, game.color, () => {
        this.updateSelection(index + 1)
        this.startGame(game.key)
      }, 22)
      const c = card.container
      const orb = addOrb(this, c, 0, -20, portrait ? h * 0.23 : 27, game.color, game.icon)
      c.add(this.add.text(0, h / 2 - 24, game.name, plainText(portrait ? 22 : 17)).setOrigin(0.5))
      if (game.trending) addTag(this, c, -w / 2 + 34, -h / 2 + 4, '🔥 HOT', NEON.hotPink)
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
    if (action === GameAction.OPTION_2) return this.setCategory('math')
    if (action === GameAction.OPTION_3) return this.setCategory('words')
    if (action === GameAction.OPTION_4) return this.setCategory('arcade')

    const count = this.gridCards.length
    const { portrait } = stage(this)
    if (this.selected === 0) {
      if ((action === GameAction.RIGHT || (portrait && action === GameAction.DOWN)) && count > 0) this.updateSelection(1)
      return
    }
    const index = this.selected - 1
    const col = index % this.columns
    if (action === GameAction.LEFT) this.updateSelection(col === 0 ? 0 : this.selected - 1)
    if (action === GameAction.RIGHT && index + 1 < count) this.updateSelection(this.selected + 1)
    if (portrait && action === GameAction.UP && index < this.columns) return this.updateSelection(0)
    if (action === GameAction.UP && index - this.columns >= 0) this.updateSelection(this.selected - this.columns)
    if (action === GameAction.DOWN && index + this.columns < count) this.updateSelection(this.selected + this.columns)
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
