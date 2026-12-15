import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addOrb, addPageTitle, addTag, createGlassCard, createHud, createTabBar, drawAurora, NEON, neonText, plainText, type GlassCard } from '../ui/genz'
import { stage } from '../ui/stage'
import { enableTapSparkles } from '../ui/theme'

// Tiny Stars: the home of the first-steps games for ages 3 to 5.

const TINY_GAMES = [
  { key: 'TinyPartyScene', icon: '🎉', name: 'ABC Party', description: 'Tap letters and numbers to hear them.', skill: 'ABC · 123', color: NEON.violet },
  { key: 'TinyLettersScene', icon: '🎈', name: 'Letter Balloons', description: 'Listen, then pop the right letter.', skill: 'Alphabet', color: NEON.hotPink },
  { key: 'TinyTraceScene', icon: '✏️', name: 'Trace It', description: 'Drag the star to write A to Z and 0 to 9.', skill: 'Writing', color: 0x14B8A6 },
  { key: 'TinyCountScene', icon: '🐥', name: 'Count & Pop', description: 'Touch and count, from 1 up to 10.', skill: 'Counting', color: 0x22C55E },
  { key: 'TinySnackScene', icon: '🍪', name: 'Snack Math', description: 'Add and take away yummy snacks.', skill: 'First math', color: NEON.orange },
  { key: 'TinyTrainScene', icon: '🚂', name: 'Number Train', description: 'Find the missing number. Choo choo!', skill: 'Number order', color: 0x0EA5E9 },
]


export class TinyHubScene extends Phaser.Scene {
  private cards: GlassCard[] = []
  private selectedIndex = 0
  private columns = 3
  private leaving = false
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'TinyHubScene' })
  }

  create() {
    inputManager.setControlProfile(CONTROL_PROFILES.navigation)
    this.leaving = false
    this.selectedIndex = 0
    this.columns = stage(this).portrait ? 2 : 3

    drawAurora(this, [NEON.yellow, NEON.pink, NEON.cyan])
    createHud(this)
    addPageTitle(this, 'Tiny Stars 🧸', 'First letters, numbers and counting · Ages 3 to 5', NEON.yellow)
    this.cards = TINY_GAMES.map((_, index) => this.createCard(index))
    createTabBar(this, 'tiny', () => this.release())
    enableTapSparkles(this)

    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.release())
    this.updateSelection(0, true)
    this.cameras.main.fadeIn(260, 18, 8, 43)
    audioManager.speak('Tiny Stars! Pick a picture to play.')
  }

  private release() {
    inputManager.setControlProfile(null)
    this.cleanupInput?.()
    this.cleanupInput = null
  }

  private createCard(index: number): GlassCard {
    const game = TINY_GAMES[index]
    const { portrait, top, bottom } = stage(this)
    const column = index % this.columns
    const row = Math.floor(index / this.columns)
    const firstY = portrait ? top + 190 : 196
    const w = portrait ? 322 : 384
    // Three rows share the height between the title and the tab bar.
    const h = portrait ? Math.min(380, (bottom - 130 - firstY) / 3 - 18) : 196
    const x = portrait ? 30 + column * 338 + w / 2 : 44 + column * 404 + w / 2
    const y = firstY + row * (h + (portrait ? 18 : 16)) + h / 2
    const card = createGlassCard(this, x, y, w, h, game.color, () => {
      this.updateSelection(index)
      this.goTo(game.key)
    }, 28)
    const c = card.container
    const orb = portrait
      ? addOrb(this, c, 0, -h / 2 + 88, 62, game.color, game.icon)
      : addOrb(this, c, -108, 0, 60, game.color, game.icon)
    card.hit.on('pointerover', () => this.tweens.add({ targets: orb, angle: 12, scale: 1.15, duration: 140 }))
    card.hit.on('pointerout', () => this.tweens.add({ targets: orb, angle: 0, scale: 1, duration: 140 }))
    if (portrait) {
      c.add(this.add.text(0, h / 2 - 112, game.name, neonText(33, '#FFFFFF', game.color)).setOrigin(0.5))
      c.add(this.add.text(0, h / 2 - 60, game.description, { ...plainText(20, '#E4DBFF', false), align: 'center', lineSpacing: -4, wordWrap: { width: w - 36 } }).setOrigin(0.5))
      addTag(this, c, w / 2 - 66, -h / 2 + 4, game.skill, 0xFFFFFF, '#2B0F57')
    } else {
      c.add(this.add.text(-24, -54, game.name, neonText(27, '#FFFFFF', game.color)).setOrigin(0, 0.5))
      c.add(this.add.text(-24, 4, game.description, { ...plainText(17, '#E4DBFF', false), wordWrap: { width: 200 } }).setOrigin(0, 0.5))
      addTag(this, c, 32, 62, game.skill, 0xFFFFFF, '#2B0F57')
    }
    c.setScale(0)
    this.tweens.add({ targets: c, scale: 1, delay: index * 70, duration: 380, ease: 'Back.easeOut' })
    return card
  }

  private handleInput(action: GameAction) {
    const i = this.selectedIndex
    const count = this.cards.length
    if (action === GameAction.BACK) this.goTo('AdventureMapScene')
    else if (action === GameAction.CONFIRM) this.goTo(TINY_GAMES[i].key)
    else if (action === GameAction.LEFT) this.updateSelection((i - 1 + count) % count)
    else if (action === GameAction.RIGHT) this.updateSelection((i + 1) % count)
    else if (action === GameAction.UP) this.updateSelection((i - this.columns + count) % count)
    else if (action === GameAction.DOWN) this.updateSelection((i + this.columns) % count)
  }

  private updateSelection(index: number, silent = false) {
    if (!silent && index !== this.selectedIndex) audioManager.playEffect('move')
    this.selectedIndex = index
    this.cards.forEach((card, cardIndex) => card.setSelected(cardIndex === index))
  }

  private goTo(key: string) {
    if (this.leaving) return
    this.leaving = true
    this.release()
    this.cameras.main.fadeOut(180, 18, 8, 43)
    this.time.delayedCall(190, () => this.scene.start(key))
  }
}
