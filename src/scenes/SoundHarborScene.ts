import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { getNode } from '../config/gameContent'
import { pinyinGenerator, type PinyinActivity, type PinyinQuestion } from '../generators/PinyinGenerator'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { useGameStore } from '../store/gameStore'
import { addHeaderBand, answerSpots, createGameHud, showQuestCheckpoint, syncAudioSettings } from './GameHud'
import { stage } from '../ui/stage'

export class SoundHarborScene extends Phaser.Scene {
  private question: PinyinQuestion | null = null
  private optionButtons: Phaser.GameObjects.Container[] = []
  private selectedIndex = 0
  private cleanupInput: (() => void) | null = null
  private promptText!: Phaser.GameObjects.Text
  private imageDisplay!: Phaser.GameObjects.Text
  private feedbackText!: Phaser.GameObjects.Text
  private activity: PinyinActivity = 'listen'
  private level = 1
  private answering = false
  private hintShown = false

  constructor() {
    super({ key: 'SoundHarborScene' })
  }

  create() {
    inputManager.setControlProfile(CONTROL_PROFILES.question)
    const node = this.getActiveNode()
    if (!node) {
      this.scene.start('AdventureMapScene')
      return
    }

    const { width, portrait } = stage(this)
    this.level = node.level
    this.activity = node.activity as PinyinActivity
    syncAudioSettings()
    this.cameras.main.setBackgroundColor('#FFF1F7')
    this.cameras.main.fadeIn(220)
    this.createCloudBackground()

    addHeaderBand(this, 0xFFE0EC, `Monsoon Harbor · ${node.title}`, '#A53460')
    this.createBackButton()
    createGameHud(this, '#9A6500')

    this.promptText = this.add.text(width / 2, portrait ? 300 : 145, '', {
      fontSize: '34px',
      color: '#79364F',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: portrait ? 640 : 820 },
    }).setOrigin(0.5)

    this.imageDisplay = this.add.text(width / 2, portrait ? 480 : 260, '', {
      fontSize: portrait ? '170px' : '94px',
      // Tall emoji are cut off at the top without this.
      padding: { top: 28 },
    }).setOrigin(0.5)

    const listenButton = this.add.text(width / 2, portrait ? 665 : 355, 'Listen again', {
      fontSize: portrait ? '30px' : '22px',
      color: '#A53460',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
      backgroundColor: '#FFFFFF',
      padding: { x: 26, y: 12 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })
    listenButton.on('pointerdown', () => this.replaySound())

    this.feedbackText = this.add.text(width / 2, portrait ? 775 : 460, '', {
      fontSize: '25px',
      color: '#A53460',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      align: 'center',
      wordWrap: { width: portrait ? 640 : 850 },
    }).setOrigin(0.5).setAlpha(0)

    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
      audioManager.stop()
    })

    this.nextQuestion()
  }

  private createCloudBackground() {
    const { left, top, right, bottom } = stage(this)
    const graphics = this.add.graphics()
    graphics.fillStyle(0xFCD7E6, 0.62)
    graphics.fillCircle(left + 100, top + 200, 72)
    graphics.fillCircle(right - 100, top + 250, 90)
    graphics.fillStyle(0xFFFFFF, 0.78)
    graphics.fillCircle(left + 130, bottom - 130, 34)
    graphics.fillCircle(left + 165, bottom - 145, 44)
    graphics.fillCircle(left + 205, bottom - 128, 32)
    graphics.fillCircle(right - 190, bottom - 120, 38)
    graphics.fillCircle(right - 148, bottom - 138, 48)
    graphics.fillCircle(right - 105, bottom - 118, 34)
  }

  private createBackButton() {
    const backBg = this.add.rectangle(64, 42, 108, 46, 0xFFFFFF, 0.94)
      .setStrokeStyle(2, 0xE6A7C0)
      .setInteractive({ useHandCursor: true })
    const backText = this.add.text(64, 42, 'Back to map', {
      fontSize: '17px',
      color: '#A53460',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })
    backBg.on('pointerdown', () => this.goBack())
    backText.on('pointerdown', () => this.goBack())
  }

  private handleInput(action: GameAction) {
    if (action === GameAction.BACK) {
      this.goBack()
      return
    }
    if (this.answering) return

    switch (action) {
      case GameAction.LEFT:
        this.updateSelection(Math.max(0, this.selectedIndex - 1))
        break
      case GameAction.RIGHT:
        this.updateSelection(Math.min(this.optionButtons.length - 1, this.selectedIndex + 1))
        break
      case GameAction.UP:
        this.updateSelection(Math.max(0, this.selectedIndex - 2))
        break
      case GameAction.DOWN:
        this.updateSelection(Math.min(this.optionButtons.length - 1, this.selectedIndex + 2))
        break
      case GameAction.CONFIRM:
        this.checkAnswer()
        break
      case GameAction.OPTION_1:
      case GameAction.OPTION_2:
      case GameAction.OPTION_3:
      case GameAction.OPTION_4:
        this.selectNumberAction(action)
        break
    }
  }

  private selectNumberAction(action: GameAction) {
    const optionIndexByAction: Partial<Record<GameAction, number>> = {
      [GameAction.OPTION_1]: 0,
      [GameAction.OPTION_2]: 1,
      [GameAction.OPTION_3]: 2,
      [GameAction.OPTION_4]: 3,
    }
    const optionIndex = optionIndexByAction[action]
    if (optionIndex === undefined || optionIndex >= this.optionButtons.length) return
    this.updateSelection(optionIndex)
    this.checkAnswer()
  }

  private nextQuestion() {
    this.answering = false
    this.hintShown = false
    this.question = pinyinGenerator.generate(this.level, this.activity)
    this.feedbackText.setAlpha(0)
    this.optionButtons.forEach((button) => button.destroy())
    this.optionButtons = []
    this.selectedIndex = 0

    const question = this.question
    this.imageDisplay.setText(question.image)
    this.promptText.setText(this.activity === 'picture'
      ? 'Look at the picture, listen, and pick the right letter'
      : 'Listen to the cloud and pick the right letter')

    const spots = answerSpots(this, 555, 142, 920)
    question.options.forEach((option, index) => {
      const button = this.createOptionButton(spots[index].x, spots[index].y, option, index)
      this.optionButtons.push(button)
    })
    this.updateSelection(0)
    this.time.delayedCall(350, () => this.replaySound())
  }

  private replaySound() {
    if (this.question && !this.answering) audioManager.speakPinyin(this.question.pinyin)
  }

  private createOptionButton(x: number, y: number, pinyin: string, index: number) {
    const background = this.add.rectangle(0, 0, 112, 70, 0xFFFFFF, 0.95)
      .setStrokeStyle(3, 0xE4AAC0)
      .setInteractive({ useHandCursor: true })
    const label = this.add.text(0, 0, pinyin, {
      fontSize: '33px',
      color: '#79364F',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)
    const button = this.add.container(x, y, [background, label])
    background.on('pointerdown', () => {
      this.updateSelection(index)
      this.checkAnswer()
    })
    return button
  }

  private updateSelection(index: number) {
    this.selectedIndex = index
    this.optionButtons.forEach((button, buttonIndex) => {
      const background = button.getAt(0) as Phaser.GameObjects.Rectangle
      const selected = buttonIndex === index
      background.setStrokeStyle(3, selected ? 0xA53460 : 0xE4AAC0)
      button.setScale((selected ? 1.08 : 1) * (stage(this).portrait ? 1.9 : 1))
    })
  }

  private checkAnswer() {
    if (!this.question || this.answering) return
    this.answering = true
    const isCorrect = this.selectedIndex === this.question.correctIndex
    const selectedButton = this.optionButtons[this.selectedIndex]
    const selectedBackground = selectedButton.getAt(0) as Phaser.GameObjects.Rectangle

    if (isCorrect) {
      selectedBackground.setFillStyle(0xF9D7E4, 1).setStrokeStyle(3, 0xA53460)
      this.feedbackText.setText('Great listening! The cloud lights up for you!').setColor('#A53460').setAlpha(1)
      const state = useGameStore.getState()
      state.addCorrect()
      showQuestCheckpoint(this, useGameStore.getState().nodeCorrect, this.getActiveNode()?.questionsRequired ?? 0)
      this.showParticles(selectedButton.x, selectedButton.y)
      audioManager.speakEncouragement()
      this.finishAfterDelay(true)
      return
    }

    selectedBackground.setFillStyle(0xFFE5E0, 1).setStrokeStyle(3, 0xD35B47)
    if (!this.hintShown) {
      this.hintShown = true
      this.feedbackText.setText('Look at the picture and press "Listen again".').setColor('#B45C24').setAlpha(1)
      audioManager.speak('Listen again, slowly')
      this.time.delayedCall(950, () => {
        if (!this.scene.isActive()) return
        selectedBackground.setFillStyle(0xFFFFFF, 0.95).setStrokeStyle(3, 0xE4AAC0)
        this.feedbackText.setAlpha(0)
        this.answering = false
        this.replaySound()
      })
      return
    }

    useGameStore.getState().addWrong()
    const correctButton = this.optionButtons[this.question.correctIndex]
    const correctBackground = correctButton.getAt(0) as Phaser.GameObjects.Rectangle
    correctBackground.setFillStyle(0xF9D7E4, 1).setStrokeStyle(3, 0xA53460)
    this.feedbackText.setText('The pink border is this cloud\'s letter.').setColor('#B45C24').setAlpha(1)
    audioManager.speakTryAgain()
    this.finishAfterDelay(false)
  }

  private finishAfterDelay(isCorrect: boolean) {
    this.time.delayedCall(1250, () => {
      if (!this.scene.isActive()) return
      const state = useGameStore.getState()
      const node = this.getActiveNode()
      if (isCorrect && node && state.nodeCorrect >= node.questionsRequired) {
        state.completeCurrentNode()
        this.scene.start('RewardScene', { returnScene: 'AdventureMapScene' })
      } else {
        this.nextQuestion()
      }
    })
  }

  private showParticles(x: number, y: number) {
    const particles = this.add.particles(x, y, 'star', {
      speed: { min: 90, max: 260 },
      angle: { min: 0, max: 360 },
      scale: { start: 0.7, end: 0 },
      lifespan: 800,
      quantity: 14,
      emitting: false,
      tint: [0xFFD740, 0xE56B8B, 0xAA6CD7],
    })
    particles.explode()
    this.time.delayedCall(950, () => particles.destroy())
  }

  private getActiveNode() {
    const state = useGameStore.getState()
    return state.currentModule === 'pinyin' && state.currentNodeId
      ? getNode('pinyin', state.currentNodeId)
      : undefined
  }

  private goBack() {
    this.cleanupInput?.()
    useGameStore.getState().setScreen('map')
    this.scene.start('AdventureMapScene')
  }
}
