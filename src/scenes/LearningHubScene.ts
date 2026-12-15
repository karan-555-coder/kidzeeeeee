import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { getLearningModule, LEARNING_MODULE_ORDER, type LearningModuleId } from '../config/learningContent'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addOrb, addPageTitle, addTag, createGlassCard, createHud, createTabBar, drawAurora, NEON, neonText, plainText, type GlassCard } from '../ui/genz'
import { stage } from '../ui/stage'
import { enableTapSparkles } from '../ui/theme'

const MODULE_EMOJI: Record<LearningModuleId, string> = {
  pinyin: '🔤',
  hanzi: '🎶',
  'english-word': '🍎',
  'english-phrase': '👋',
  poetry: '⭐',
}

const MODULE_VIBE: Record<LearningModuleId, string> = {
  pinyin: 'A for 🥭 energy',
  hanzi: 'Rhymes that slap 🎤',
  'english-word': 'New words unlocked 🔓',
  'english-phrase': 'Talk like a pro 💬',
  poetry: 'Sing-along mode 🎵',
}

// Bento layout for wide screens: three cards on top, two wide cards below.
const WIDE_LAYOUT = [
  { x: 44, y: 196, w: 384, h: 196 },
  { x: 448, y: 196, w: 384, h: 196 },
  { x: 852, y: 196, w: 384, h: 196 },
  { x: 44, y: 408, w: 584, h: 196 },
  { x: 652, y: 408, w: 584, h: 196 },
]

export class LearningHubScene extends Phaser.Scene {
  private cards: GlassCard[] = []
  private selectedIndex = 0
  private leaving = false
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'LearningHubScene' })
  }

  create() {
    inputManager.setControlProfile(CONTROL_PROFILES.navigation)
    this.cards = []
    this.selectedIndex = 0
    this.leaving = false

    drawAurora(this, [NEON.orange, NEON.violet, NEON.lime])
    createHud(this)
    addPageTitle(this, 'Learning Hall 📚', 'Level up your brain, one card at a time 🚀', NEON.orange)
    LEARNING_MODULE_ORDER.forEach((moduleId, index) => this.cards.push(this.createCard(moduleId, index)))
    createTabBar(this, 'learn', () => this.release())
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

  private boxFor(index: number) {
    const { portrait, top, bottom } = stage(this)
    if (!portrait) return WIDE_LAYOUT[index]
    const firstY = top + 186
    const step = (bottom - 130 - firstY) / LEARNING_MODULE_ORDER.length
    return { x: 30, y: firstY + index * step, w: 660, h: step - 16 }
  }

  private createCard(moduleId: LearningModuleId, index: number): GlassCard {
    const module = getLearningModule(moduleId)
    const box = this.boxFor(index)
    const { w, h } = box
    const card = createGlassCard(this, box.x + w / 2, box.y + h / 2, w, h, module.accentColor, () => {
      this.updateSelection(index)
      this.startModule(moduleId)
    }, 28)
    const c = card.container
    const orb = addOrb(this, c, -w / 2 + 70, -10, 42, module.accentColor, MODULE_EMOJI[moduleId])
    card.hit.on('pointerover', () => this.tweens.add({ targets: orb, angle: 12, scale: 1.15, duration: 140 }))
    card.hit.on('pointerout', () => this.tweens.add({ targets: orb, angle: 0, scale: 1, duration: 140 }))
    const textX = -w / 2 + 132
    const { portrait } = stage(this)
    c.add(this.add.text(textX, -h / 2 + 40, module.name, neonText(27, '#FFFFFF', module.accentColor)).setOrigin(0, 0.5))
    c.add(this.add.text(textX, -h / 2 + 72, MODULE_VIBE[moduleId], plainText(portrait ? 18 : 15, '#FFD9F5')).setOrigin(0, 0.5))
    c.add(this.add.text(textX, 14, module.description, {
      ...plainText(portrait ? 19 : 16, '#E4DBFF', false),
      wordWrap: { width: w - 160 },
      lineSpacing: -2,
    }).setOrigin(0, 0.5))
    addTag(this, c, textX + 70, h / 2 - 30, `${module.sessionQuestions} per round · ${module.questions.length}+ cards`, 0xFFFFFF, '#2B0F57')
    c.setScale(0)
    this.tweens.add({ targets: c, scale: 1, delay: index * 70, duration: 380, ease: 'Back.easeOut' })
    return card
  }

  private handleInput(action: GameAction) {
    if (action === GameAction.BACK) return this.goTo('AdventureMapScene')
    if (action === GameAction.CONFIRM) return this.startModule(LEARNING_MODULE_ORDER[this.selectedIndex])
    const i = this.selectedIndex
    if (action === GameAction.LEFT) this.updateSelection((i - 1 + this.cards.length) % this.cards.length)
    if (action === GameAction.RIGHT) this.updateSelection((i + 1) % this.cards.length)
    if (stage(this).portrait) {
      if (action === GameAction.UP) this.updateSelection((i - 1 + this.cards.length) % this.cards.length)
      if (action === GameAction.DOWN) this.updateSelection((i + 1) % this.cards.length)
      return
    }
    if (action === GameAction.DOWN) this.updateSelection(i < 3 ? (i === 2 ? 4 : 3 + Math.min(i, 1)) : i)
    if (action === GameAction.UP) this.updateSelection(i >= 3 ? (i === 3 ? 0 : 2) : i)
  }

  private updateSelection(index: number, silent = false) {
    if (!silent && index !== this.selectedIndex) audioManager.playEffect('move')
    this.selectedIndex = index
    this.cards.forEach((card, cardIndex) => card.setSelected(cardIndex === index))
  }

  private startModule(moduleId: LearningModuleId) {
    if (this.leaving) return
    this.leaving = true
    this.release()
    this.cameras.main.fadeOut(180, 18, 8, 43)
    this.time.delayedCall(190, () => this.scene.start('LearningQuestScene', { moduleId }))
  }

  private goTo(key: string) {
    if (this.leaving) return
    this.leaving = true
    this.release()
    this.cameras.main.fadeOut(180, 18, 8, 43)
    this.time.delayedCall(190, () => this.scene.start(key))
  }
}
