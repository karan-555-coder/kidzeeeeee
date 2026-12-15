import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { getNode } from '../config/gameContent'
import { useGameStore } from '../store/gameStore'
import { COVER, stage } from '../ui/stage'

export interface GameHud {
  update: () => void
}

export function showQuestCheckpoint(scene: Phaser.Scene, correctCount: number, questionsRequired: number) {
  if (correctCount === 0 || correctCount >= questionsRequired || correctCount % 3 !== 0) return

  const checkpoint = scene.add.container(stage(scene).width / 2, stage(scene).height / 2 + 70)
  const panel = scene.add.rectangle(0, 0, 340, 86, 0xFFFFFF, 0.96)
    .setStrokeStyle(3, 0xFFD05B, 1)
  const title = scene.add.text(0, -15, 'Star Stop', {
    fontSize: '27px',
    color: '#A76400',
    fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
    fontStyle: 'bold',
  }).setOrigin(0.5)
  const detail = scene.add.text(0, 20, `Done ${correctCount}/${questionsRequired}`, {
    fontSize: '17px',
    color: '#6C5E42',
    fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
  }).setOrigin(0.5)
  checkpoint.add([panel, title, detail])
  checkpoint.setAlpha(0).setScale(0.88)

  scene.tweens.add({
    targets: checkpoint,
    alpha: 1,
    scale: 1,
    y: checkpoint.y - 30,
    duration: 220,
    ease: 'Back.easeOut',
    onComplete: () => {
      scene.tweens.add({
        targets: checkpoint,
        alpha: 0,
        y: checkpoint.y - 18,
        delay: 550,
        duration: 180,
        onComplete: () => checkpoint.destroy(),
      })
    },
  })
}

/** Colored strip behind the title and progress. It reaches the top and sides of any screen. */
export function addHeaderBand(scene: Phaser.Scene, color: number, title: string, textColor: string) {
  const { width, portrait } = stage(scene)
  scene.add.rectangle(width / 2, portrait ? 190 : 92, COVER, COVER, color, 1).setOrigin(0.5, 1)
  scene.add.text(width / 2, portrait ? 102 : 26, title, {
    fontSize: portrait ? '34px' : '28px',
    color: textColor,
    fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
    fontStyle: 'bold',
  }).setOrigin(0.5)
}

/** Four answer buttons: one row on wide screens, two larger rows on upright ones. */
export function answerSpots(scene: Phaser.Scene, wideY: number, wideGap: number, uprightY: number) {
  const { width, portrait } = stage(scene)
  return Array.from({ length: 4 }, (_, i) => (portrait
    ? { x: width / 2 + (i % 2 === 0 ? -150 : 150), y: uprightY + Math.floor(i / 2) * 170 }
    : { x: width / 2 + (i - 1.5) * wideGap, y: wideY }))
}

export function createGameHud(scene: Phaser.Scene, color: string): GameHud {
  const { width, portrait } = stage(scene)
  const progressY = portrait ? 144 : 62
  let progressDots: Phaser.GameObjects.Arc[] = []
  const scoreText = scene.add.text(width - 30, 28, '', {
    fontSize: '21px',
    color,
    fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
    fontStyle: 'bold',
  }).setOrigin(1, 0)

  const progressText = scene.add.text(width / 2, progressY, '', {
    fontSize: '18px',
    color: '#426273',
    fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
  }).setOrigin(0.5)

  const comboText = scene.add.text(width - 30, 55, '', {
    fontSize: '15px',
    color: '#B56B00',
    fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
  }).setOrigin(1, 0)

  const update = () => {
    const state = useGameStore.getState()
    const node = state.currentModule && state.currentNodeId
      ? getNode(state.currentModule, state.currentNodeId)
      : undefined
    scoreText.setText(`Score ${state.score}`)
    comboText.setText(state.combo > 1 ? `Combo ${state.combo}` : '')
    if (!node) {
      progressText.setText('')
      return
    }

    if (progressDots.length !== node.questionsRequired) {
      progressDots.forEach((dot) => dot.destroy())
      progressDots = []
      const spacing = Math.min(26, 240 / Math.max(1, node.questionsRequired - 1))
      const startX = width / 2 - ((node.questionsRequired - 1) * spacing) / 2
      for (let index = 0; index < node.questionsRequired; index += 1) {
        progressDots.push(scene.add.circle(startX + index * spacing, progressY + 22, 6, 0xD8E6EC, 1)
          .setStrokeStyle(1, 0x8EB2C2, 1))
      }
    }

    progressText.setText(`Progress ${state.nodeCorrect}/${node.questionsRequired}`)
    progressDots.forEach((dot, index) => {
      const complete = index < state.nodeCorrect
      dot.setFillStyle(complete ? 0xFFD740 : 0xD8E6EC, 1)
      dot.setStrokeStyle(1, complete ? 0xC89200 : 0x8EB2C2, 1)
    })
  }

  const unsubscribe = useGameStore.subscribe(update)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe)
  update()

  return { update }
}

export function syncAudioSettings() {
  const state = useGameStore.getState()
  audioManager.setMuted(state.isMuted)
  audioManager.setVolume(state.volume)
}