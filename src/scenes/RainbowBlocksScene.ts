import Phaser from 'phaser'
import { Engine, type TetrisGameState } from 'tetris-engine'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { useGameStore } from '../store/gameStore'
import { COVER, onStage, stage } from '../ui/stage'

const BLOCK_COLORS: Record<string, number> = {
  IShape: 0x52B6FF,
  JShape: 0x5474E9,
  LShape: 0xF49A45,
  OShape: 0xF7D857,
  SShape: 0x66C97B,
  TShape: 0xB27CE3,
  ZShape: 0xE86C78,
}

const BLOCK_NAMES: Record<string, string> = {
  IShape: 'Long bar',
  JShape: 'Blue hook',
  LShape: 'Orange hook',
  OShape: 'Square',
  SShape: 'Rainbow S',
  TShape: 'Little T',
  ZShape: 'Zigzag Z',
}

export class RainbowBlocksScene extends Phaser.Scene {
  private readonly columns = 8
  private readonly rows = 14
  private cellSize = 30
  private boardLeft = 0
  private boardTop = 0
  private engine!: Engine
  private engineState!: TetrisGameState
  private cells: Phaser.GameObjects.Rectangle[][] = []
  private cleanupInput: (() => void) | null = null
  private dropEvent!: Phaser.Time.TimerEvent
  private linesText!: Phaser.GameObjects.Text
  private nextText!: Phaser.GameObjects.Text
  private tutorialOverlay?: Phaser.GameObjects.Container
  private gameEnded = false

  constructor() {
    super({ key: 'RainbowBlocksScene' })
  }

  create() {
    this.cleanupInput?.()
    this.cleanupInput = null
    this.dropEvent?.remove(false)
    this.cells = []
    this.tutorialOverlay = undefined
    this.gameEnded = false

    const { width, height, portrait } = stage(this)
    this.cellSize = portrait ? 57 : 30
    this.cameras.main.setBackgroundColor('#FAF7FF')
    this.createBackground()
    this.createBackButton()
    this.add.text(width / 2, 42, 'Rainbow Blocks', {
      fontSize: '31px',
      color: '#5A3C7D',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)
    this.add.text(width / 2 + (portrait ? 40 : 0), 76, 'Left/right to move, up to turn, down to drop', {
      fontSize: '17px',
      color: '#775F92',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
    }).setOrigin(0.5)

    this.boardLeft = portrait ? 32 : width / 2 - 185
    this.boardTop = portrait ? 125 : 118
    this.createBoard()
    this.createInfoPanel(width)

    this.engine = new Engine(this.columns, this.rows, (state) => {
      const previousLines = this.engineState?.statistic.countLinesReduced ?? 0
      const previousShapes = this.engineState?.statistic.countShapesFalled ?? 0
      this.engineState = state
      if (state.statistic.countLinesReduced > previousLines) audioManager.playEffect('clear')
      else if (state.statistic.countShapesFalled > previousShapes) audioManager.playEffect('drop')
      this.renderBoard()
    })
    this.engine.start()
    for (let step = 0; step < 4; step += 1) {
      this.engine.moveDown()
    }
    this.engineState = this.engine.state
    this.renderBoard()

    this.dropEvent = this.time.addEvent({
      delay: 820,
      loop: true,
      callback: () => this.moveDown(false),
    })
    this.cleanupInput = inputManager.onInput((action) => this.handleInput(action))
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup())
    this.createTutorial(width, height)
    inputManager.setControlProfile(CONTROL_PROFILES.blocksTutorial)
  }

  private createBackground() {
    const graphics = this.add.graphics()
    onStage(this, ({ left, right, bottom, width, fullWidth }) => {
      graphics.clear()
      graphics.fillStyle(0xEFDFFF, 0.72)
      graphics.fillCircle(left + 120, 175, 100)
      graphics.fillCircle(right - 105, 175, 110)
      graphics.fillStyle(0xE8F8D8, 0.74)
      graphics.fillEllipse(width / 2, bottom + 55, fullWidth * 1.2, 220)
    })
  }

  private createBackButton() {
    const button = this.add.text(72, 42, 'Play Zone', {
      fontSize: '17px',
      color: '#5A3C7D',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
      backgroundColor: '#FFFFFF',
      padding: { x: 16, y: 10 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })
    button.on('pointerdown', () => this.returnToHub())
  }

  private createBoard() {
    const boardWidth = this.columns * this.cellSize
    const boardHeight = this.rows * this.cellSize
    this.add.rectangle(this.boardLeft + boardWidth / 2, this.boardTop + boardHeight / 2, boardWidth + 18, boardHeight + 18, 0xFFFFFF, 0.96)
      .setStrokeStyle(4, 0xB785E2, 0.82)

    for (let row = 0; row < this.rows; row += 1) {
      const cells: Phaser.GameObjects.Rectangle[] = []
      for (let column = 0; column < this.columns; column += 1) {
        const cell = this.add.rectangle(
          this.boardLeft + column * this.cellSize + this.cellSize / 2,
          this.boardTop + row * this.cellSize + this.cellSize / 2,
          this.cellSize - 3,
          this.cellSize - 3,
          0xEEF3F6,
          1,
        ).setStrokeStyle(1, 0xD5E0E6, 1)
        cells.push(cell)
      }
      this.cells.push(cells)
    }
  }

  private createInfoPanel(width: number) {
    const { portrait } = stage(this)
    const panelX = portrait ? 607 : width / 2 + 205
    const panelWidth = portrait ? 186 : 245
    this.add.rectangle(panelX, 235, panelWidth, 208, 0xFFFFFF, 0.95)
      .setStrokeStyle(3, 0xC4A4EA, 0.78)
    this.add.text(panelX, 166, 'Next', {
      fontSize: '20px',
      color: '#5A3C7D',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)
    this.nextText = this.add.text(panelX, 213, '', {
      fontSize: '26px',
      color: '#775F92',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: panelWidth - 30 },
    }).setOrigin(0.5)
    this.linesText = this.add.text(panelX, 282, '', {
      fontSize: '20px',
      color: '#775F92',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      align: 'center',
      wordWrap: { width: panelWidth - 30 },
    }).setOrigin(0.5)
    this.add.text(panelX, 350, 'Fill a row to clear it', {
      fontSize: '15px',
      color: '#8798A4',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      align: 'center',
      wordWrap: { width: panelWidth - 30 },
    }).setOrigin(0.5)
  }

  private createTutorial(width: number, height: number) {
    const shade = this.add.rectangle(width / 2, height / 2, COVER, COVER, 0xFAF7FF, 0.9)
    const panel = this.add.rectangle(width / 2, height / 2, 560, 330, 0xFFFFFF, 0.98)
      .setStrokeStyle(4, 0xB785E2, 0.9)
    const title = this.add.text(width / 2, height / 2 - 118, 'How to play Rainbow Blocks', {
      fontSize: '34px', color: '#5A3C7D', fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif', fontStyle: 'bold',
    }).setOrigin(0.5)
    const instructions = this.add.text(width / 2, height / 2 - 30, 'Mouse/touch: use the Left, Turn, Right and Drop buttons\nKeyboard: ← → move, ↑ / Enter / Space turn, ↓ drop faster\nGamepad: stick or D-pad to move, A / X to turn', {
      fontSize: '17px', color: '#775F92', fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif', align: 'center', lineSpacing: 11,
    }).setOrigin(0.5)
    const start = this.add.text(width / 2, height / 2 + 102, 'Let\'s build!', {
      fontSize: '22px', color: '#FFFFFF', fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif', fontStyle: 'bold', backgroundColor: '#9C71D0', padding: { x: 32, y: 12 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })
    start.on('pointerdown', () => this.dismissTutorial())
    this.tutorialOverlay = this.add.container(0, 0, [shade, panel, title, instructions, start]).setDepth(30)
  }

  private dismissTutorial() {
    this.tutorialOverlay?.destroy(true)
    this.tutorialOverlay = undefined
    audioManager.playEffect('tap')
    inputManager.setControlProfile(CONTROL_PROFILES.blocksPlay)
  }

  private handleInput(action: GameAction) {
    if (this.tutorialOverlay) {
      if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) this.dismissTutorial()
      if (action === GameAction.BACK) this.returnToHub()
      return
    }
    if (action === GameAction.BACK) {
      this.returnToHub()
      return
    }
    if (this.gameEnded) {
      if (action === GameAction.CONFIRM) this.scene.restart()
      return
    }
    if (action === GameAction.LEFT) this.moveLeft()
    if (action === GameAction.RIGHT) this.moveRight()
    if (action === GameAction.UP || action === GameAction.CONFIRM || action === GameAction.OPTION_1) this.rotate()
    if (action === GameAction.DOWN) this.moveDown(true)
  }

  private moveLeft() {
    if (!this.gameEnded && !this.tutorialOverlay) {
      const previousState = this.engineState
      this.engine.moveLeft()
      if (this.engineState !== previousState) audioManager.playEffect('move')
    }
  }

  private moveRight() {
    if (!this.gameEnded && !this.tutorialOverlay) {
      const previousState = this.engineState
      this.engine.moveRight()
      if (this.engineState !== previousState) audioManager.playEffect('move')
    }
  }

  private rotate() {
    if (!this.gameEnded && !this.tutorialOverlay) {
      const previousState = this.engineState
      this.engine.rotate()
      if (this.engineState !== previousState) audioManager.playEffect('rotate')
    }
  }

  private moveDown(manual = true) {
    if (!this.gameEnded && !this.tutorialOverlay) {
      const previousState = this.engineState
      this.engine.moveDown()
      if (manual && this.engineState !== previousState) audioManager.playEffect('move')
    }
  }

  private renderBoard() {
    if (!this.engineState) return
    this.engineState.body.forEach((row, rowIndex) => {
      row.forEach((cell, columnIndex) => {
        const target = this.cells[rowIndex]?.[columnIndex]
        if (!target) return
        if (cell.val === 0) {
          target.setFillStyle(0xEEF3F6, 1).setStrokeStyle(1, 0xD5E0E6, 1)
          return
        }
        const shapeName = cell.cssClasses.find((cssClass) => cssClass?.endsWith('Shape')) ?? ''
        const color = BLOCK_COLORS[shapeName] ?? 0x9C71D0
        target.setFillStyle(color, cell.val === 1 ? 0.94 : 0.7).setStrokeStyle(1, 0xFFFFFF, 0.9)
      })
    })
    const nextShapeName = this.engineState.nextShape.name ?? ''
    this.nextText.setText(BLOCK_NAMES[nextShapeName] ?? 'Getting ready')
    this.linesText.setText(`Rows cleared ${this.engineState.statistic.countLinesReduced}\nBlocks dropped ${this.engineState.statistic.countShapesFalled}`)
    if (this.engineState.gameStatus === 3) this.finishGame()
  }

  private finishGame() {
    if (this.gameEnded) return
    this.gameEnded = true
    inputManager.setControlProfile(CONTROL_PROFILES.blocksResult)
    this.dropEvent.remove(false)
    const lines = this.engineState.statistic.countLinesReduced
    audioManager.playEffect(lines > 0 ? 'success' : 'fail')
    if (lines > 0) useGameStore.getState().addStars(Math.min(3, lines))
    const panel = this.add.rectangle(stage(this).width / 2, stage(this).height / 2, 450, 215, 0xFFFFFF, 0.97)
      .setStrokeStyle(4, 0xB785E2, 0.9)
    this.add.text(panel.x, panel.y - 46, 'Round complete!', {
      fontSize: '31px',
      color: '#5A3C7D',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
    }).setOrigin(0.5)
    this.add.text(panel.x, panel.y + 2, `You cleared ${lines} rainbow rows`, {
      fontSize: '20px',
      color: '#775F92',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
    }).setOrigin(0.5)
    const restart = this.add.text(panel.x, panel.y + 64, 'Play again', {
      fontSize: '22px',
      color: '#FFFFFF',
      fontFamily: '"Baloo 2", Nunito, Segoe UI, Arial, sans-serif',
      fontStyle: 'bold',
      backgroundColor: '#9C71D0',
      padding: { x: 28, y: 12 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true })
    restart.on('pointerdown', () => this.scene.restart())
  }

  private returnToHub() {
    this.scene.start('RelaxationHubScene')
  }

  private cleanup() {
    inputManager.setControlProfile(null)
    this.cleanupInput?.()
    this.cleanupInput = null
    this.dropEvent?.remove(false)
  }
}
