import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { inputManager, type ControlProfile } from '../input/InputManager'
import { useGameStore } from '../store/gameStore'
import { confetti, createBackPill, createPillButton, drawSky, enableTapSparkles, textStyle, type SkyTheme } from './theme'
import { COVER, stage } from './stage'

// Shared pieces for the Play Zone learning games: title header, stat chips and the star result card.

export function setupGameScreen(scene: Phaser.Scene, sky: SkyTheme, title: string, subtitle: string, onBack: () => void, backLabel = 'Play Zone') {
  const { width, portrait } = stage(scene)
  drawSky(scene, sky, { hills: false })
  createBackPill(scene, backLabel, onBack)
  enableTapSparkles(scene)
  // Upright screens are too narrow for the title to sit next to the back button.
  scene.add.text(width / 2, portrait ? 122 : 44, title, { ...textStyle(44, '#FFFFFF'), stroke: '#2B2350', strokeThickness: 8 }).setOrigin(0.5)
  scene.add.text(width / 2, portrait ? 174 : 88, subtitle, {
    ...textStyle(portrait ? 22 : 19, '#FFFFFF'),
    align: 'center',
    wordWrap: { width: width - 60 },
    shadow: { offsetX: 0, offsetY: 2, color: 'rgba(43,35,80,0.55)', blur: 4, fill: true },
  }).setOrigin(0.5)
}

/** A rounded stat chip like "⭐ 12". Returns the text so it can be updated. */
export function addStatChip(scene: Phaser.Scene, x: number, y: number, label: string, color = 0xFFFFFF) {
  const g = scene.add.graphics()
  g.fillStyle(0x2B2350, 0.18)
  g.fillRoundedRect(x - 85, y - 20, 170, 46, 23)
  g.fillStyle(color, 1)
  g.fillRoundedRect(x - 85, y - 24, 170, 46, 23)
  return scene.add.text(x, y - 1, label, textStyle(21, '#2B2350')).setOrigin(0.5)
}

export interface ResultOptions {
  stars: number
  title: string
  detail: string
  color: number
  speech: string
  resultProfile: ControlProfile
  onExit: () => void
  /** Defaults to "Play Zone". */
  exitLabel?: string
}

export function showResultPanel(scene: Phaser.Scene, options: ResultOptions) {
  const { width, height } = stage(scene)
  const stars = Phaser.Math.Clamp(options.stars, 1, 3)
  useGameStore.getState().addStars(stars)
  audioManager.playEffect('success')
  audioManager.speak(options.speech)
  inputManager.setControlProfile(options.resultProfile)
  for (let i = 0; i < 5; i++) {
    scene.time.delayedCall(i * 160, () => confetti(scene, Phaser.Math.Between(150, width - 150), height / 2 + Phaser.Math.Between(-210, 40), 22))
  }
  const layer = scene.add.container(width / 2, height / 2).setDepth(80)
  const dim = scene.add.rectangle(0, 0, COVER, COVER, 0x2B2350, 0.45)
  const panel = scene.add.graphics()
  panel.fillStyle(0x2B2350, 0.25)
  panel.fillRoundedRect(-290, -170, 580, 350, 36)
  panel.fillStyle(0xFFFFFF, 1)
  panel.fillRoundedRect(-290, -180, 580, 350, 36)
  panel.lineStyle(6, options.color, 1)
  panel.strokeRoundedRect(-290, -180, 580, 350, 36)
  const hex = `#${options.color.toString(16).padStart(6, '0')}`
  const title = scene.add.text(0, -120, options.title, textStyle(34, hex)).setOrigin(0.5)
  const starRow = scene.add.text(0, -55, '★'.repeat(stars) + '☆'.repeat(3 - stars), { ...textStyle(64, '#FACC15'), stroke: '#2B2350', strokeThickness: 6 }).setOrigin(0.5)
  const detail = scene.add.text(0, 12, `${options.detail} · +${stars} stars`, { ...textStyle(21, '#6B6390', false), align: 'center', wordWrap: { width: 520 } }).setOrigin(0.5)
  layer.add([dim, panel, title, starRow, detail])
  layer.setScale(0.6).setAlpha(0)
  scene.tweens.add({ targets: layer, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' })
  scene.time.delayedCall(300, () => {
    createPillButton(scene, width / 2 - 110, height / 2 + 100, 'Play again', 0x8B5CF6, () => scene.scene.restart(), { width: 190 }).container.setDepth(81)
    createPillButton(scene, width / 2 + 110, height / 2 + 100, options.exitLabel ?? 'Play Zone', 0x14B8A6, options.onExit, { width: 190 }).container.setDepth(81)
  })
  return stars
}
