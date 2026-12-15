import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { getWorld, WORLD_ORDER, type GameModule } from '../config/gameContent'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { useGameStore } from '../store/gameStore'
import { addPageTitle, createGlassCard, createHud, createTabBar, drawAurora, NEON, neonText, plainText, type GlassCard } from '../ui/genz'
import { enableTapSparkles } from '../ui/theme'
import { stage } from '../ui/stage'

const COMPANION_EMOJI: Record<GameModule, string> = { math: '🐰', comparison: '🐊', pinyin: '🦜' }

interface CompanionCard {
  card: GlassCard
  module: GameModule
  emoji: Phaser.GameObjects.Text
  status: Phaser.GameObjects.Text
  tag: Phaser.GameObjects.Text
  bar: Phaser.GameObjects.Graphics
  barWidth: number
}


export class CompanionScene extends Phaser.Scene {
  private cards: CompanionCard[] = []
  private selectedIndex = 0
  private leaving = false
  private cleanupInput: (() => void) | null = null
  private unsubscribeStore: (() => void) | null = null
  private detailText!: Phaser.GameObjects.Text

  constructor() {
    super({ key: 'CompanionScene' })
  }

  create() {
    inputManager.setControlProfile(CONTROL_PROFILES.navigation)
    const { width, bottom, portrait } = stage(this)
    this.cards = []
    this.selectedIndex = 0
    this.leaving = false

    drawAurora(this, [NEON.lime, NEON.cyan, NEON.violet])
    createHud(this)
    addPageTitle(this, 'Friends 🐾', 'Collect pieces to unlock your island squad 💚', NEON.lime)

    WORLD_ORDER.forEach((module, index) => {
      this.cards.push(this.createCard(module, index))
    })
    this.detailText = this.add.text(width / 2, portrait ? bottom - 160 : 578, '', { ...plainText(portrait ? 22 : 19, '#E4DBFF', false), align: 'center', wordWrap: { width: portrait ? 640 : 900 } }).setOrigin(0.5)

    createTabBar(this, 'friends', () => this.release())
    enableTapSparkles(this)

    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.unsubscribeStore = useGameStore.subscribe(() => this.refreshState())
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.release())

    this.refreshState()
    this.updateSelection(0, true)
    this.cameras.main.fadeIn(260, 18, 8, 43)
  }

  private release() {
    inputManager.setControlProfile(null)
    this.cleanupInput?.()
    this.cleanupInput = null
    this.unsubscribeStore?.()
    this.unsubscribeStore = null
  }

  private createCard(module: GameModule, index: number): CompanionCard {
    const world = getWorld(module)
    const { width, top, bottom, portrait } = stage(this)
    const firstY = top + 190
    const step = (bottom - 205 - firstY) / WORLD_ORDER.length
    const w = portrait ? 660 : 360
    const h = portrait ? step - 16 : 340
    const x = portrait ? width / 2 : width / 2 + (index - 1) * (w + 30)
    const y = portrait ? firstY + index * step + h / 2 : 372
    const card = createGlassCard(this, x, y, w, h, world.primaryColor, () => {
      this.updateSelection(index)
      this.cheer(index)
    }, 30)
    const c = card.container
    // Upright: the friend on the left and the words on the right.
    const faceX = portrait ? -w / 2 + 125 : 0
    const faceY = portrait ? 4 : -66
    const textX = portrait ? 90 : 0
    const textY = portrait ? -80 : 0
    const halo = this.add.graphics()
    halo.fillStyle(world.primaryColor, 0.35)
    halo.fillCircle(faceX, faceY - 4, 76)
    halo.fillStyle(world.primaryColor, 0.6)
    halo.fillCircle(faceX, faceY - 4, 60)
    const emoji = this.add.text(faceX, faceY, COMPANION_EMOJI[module], { fontSize: '84px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    this.tweens.add({ targets: emoji, y: faceY - 10, duration: 1000 + index * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    const name = this.add.text(textX, textY + 34, world.companionName, neonText(28, '#FFFFFF', world.primaryColor)).setOrigin(0.5)
    const home = this.add.text(textX, textY + 68, `📍 ${world.name}`, plainText(16, '#C9B8FF', false)).setOrigin(0.5)
    const barWidth = 250
    const barBack = this.add.graphics({ x: textX, y: textY })
    barBack.fillStyle(0xFFFFFF, 0.14)
    barBack.fillRoundedRect(-barWidth / 2, 98, barWidth, 16, 8)
    const bar = this.add.graphics({ x: textX, y: textY })
    const status = this.add.text(textX, textY + 136, '', plainText(17, '#FFFFFF')).setOrigin(0.5)
    const tag = this.add.text(w / 2 - 20, -h / 2 + 24, '', {
      ...plainText(14, '#1A0B3A'),
      backgroundColor: '#FFFFFF',
      padding: { left: 10, right: 10, top: 3, bottom: 3 },
    }).setOrigin(1, 0.5)
    c.add([halo, emoji, name, home, barBack, bar, status, tag])
    c.setScale(0)
    this.tweens.add({ targets: c, scale: 1, delay: index * 90, duration: 380, ease: 'Back.easeOut' })
    return { card, module, emoji, status, tag, bar, barWidth }
  }

  private refreshState() {
    const state = useGameStore.getState()
    this.cards.forEach((entry) => {
      const world = getWorld(entry.module)
      const fragments = state.companionFragments[entry.module]
      const needed = world.companionUnlockFragments
      const unlocked = fragments >= needed
      entry.status.setText(unlocked ? 'On your team! 🎉' : `🧩 ${fragments}/${needed} pieces`)
      entry.tag.setText(unlocked ? '✅ Unlocked' : '🔒 Locked')
      entry.tag.setBackgroundColor(unlocked ? '#A3E635' : '#FFFFFF')
      entry.emoji.setAlpha(unlocked ? 1 : 0.45)
      entry.bar.clear()
      const progress = Math.min(1, fragments / needed)
      if (progress > 0) {
        entry.bar.fillStyle(world.primaryColor, 1)
        entry.bar.fillRoundedRect(-entry.barWidth / 2, 98, Math.max(16, entry.barWidth * progress), 16, 8)
        entry.bar.fillStyle(0xFFFFFF, 0.4)
        entry.bar.fillRoundedRect(-entry.barWidth / 2 + 4, 100, Math.max(8, entry.barWidth * progress - 8), 4, 2)
      }
    })
    this.updateDetail()
  }

  private cheer(index: number) {
    const entry = this.cards[index]
    audioManager.playEffect('collect')
    this.tweens.add({ targets: entry.emoji, angle: { from: -15, to: 15 }, scale: { from: 1.3, to: 1 }, duration: 260, yoyo: true })
  }

  private handleInput(action: GameAction) {
    switch (action) {
      case GameAction.LEFT:
      case GameAction.UP:
        this.updateSelection((this.selectedIndex - 1 + this.cards.length) % this.cards.length)
        break
      case GameAction.RIGHT:
      case GameAction.DOWN:
        this.updateSelection((this.selectedIndex + 1) % this.cards.length)
        break
      case GameAction.CONFIRM:
        this.cheer(this.selectedIndex)
        break
      case GameAction.BACK:
      case GameAction.OPTION_4:
        this.returnToMap()
        break
    }
  }

  private updateSelection(index: number, silent = false) {
    if (!silent && index !== this.selectedIndex) audioManager.playEffect('move')
    this.selectedIndex = index
    this.cards.forEach((entry, cardIndex) => entry.card.setSelected(cardIndex === index))
    this.updateDetail()
  }

  private updateDetail() {
    if (!this.detailText || !this.cards.length) return
    const module = WORLD_ORDER[this.selectedIndex]
    if (!module) return
    const world = getWorld(module)
    const fragments = useGameStore.getState().companionFragments[module]
    const remaining = Math.max(0, world.companionUnlockFragments - fragments)
    this.detailText.setText(remaining === 0
      ? `✨ ${world.companionName} is ready to explore ${world.name} with you!`
      : `Finish stops in ${world.name} to earn ${remaining} more piece${remaining === 1 ? '' : 's'} and meet ${world.companionName} ✨`)
  }

  private returnToMap() {
    if (this.leaving) return
    this.leaving = true
    this.release()
    this.cameras.main.fadeOut(180, 18, 8, 43)
    this.time.delayedCall(190, () => this.scene.start('AdventureMapScene'))
  }
}
