import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { addStatChip, setupGameScreen, showResultPanel } from '../ui/gameKit'
import { popHype, SKIES, textStyle } from '../ui/theme'

// Number Merge: slide the tiles, two equal numbers add up into one.
// Kids practise doubling and addition (2+2=4, 4+4=8 … all the way to 64).

const SIZE = 4
const TILE = 104
const GAP = 12
const GOAL = 64
const BOARD = SIZE * TILE + (SIZE + 1) * GAP
const TILE_COLORS: Record<number, number> = {
  2: 0x38BDF8, 4: 0x22C55E, 8: 0xFACC15, 16: 0xFB923C, 32: 0xF43F5E, 64: 0xA855F7, 128: 0xEC4899,
}
const NUMBER_WORDS: Record<number, string> = { 2: 'two', 4: 'four', 8: 'eight', 16: 'sixteen', 32: 'thirty two', 64: 'sixty four' }

type Direction = 'left' | 'right' | 'up' | 'down'

export class NumberMergeScene extends Phaser.Scene {
  private grid: number[][] = []
  private tiles: Phaser.GameObjects.Container[] = []
  private boardX = 0
  private boardY = 0
  private moves = 0
  private best = 2
  private finished = false
  private sumsLearned = new Set<number>()
  private movesText!: Phaser.GameObjects.Text
  private bestText!: Phaser.GameObjects.Text
  private ladder: Phaser.GameObjects.Text[] = []
  private cleanupInput: (() => void) | null = null
  private swipeStart: Phaser.Math.Vector2 | null = null
  private lastPop: Phaser.GameObjects.Text | null = null

  constructor() {
    super({ key: 'NumberMergeScene' })
  }

  create() {
    const { width } = this.scale
    this.grid = Array.from({ length: SIZE }, () => Array<number>(SIZE).fill(0))
    this.tiles = []
    this.ladder = []
    this.moves = 0
    this.best = 2
    this.finished = false
    this.sumsLearned = new Set()
    this.lastPop = null

    setupGameScreen(this, SKIES.dream, 'Number Merge 🔢', 'Slide the tiles! Two same numbers add up into one. Make 64!', () => this.leave())
    this.boardX = width / 2 - BOARD / 2
    this.boardY = 128

    this.drawBoard()
    this.drawSidePanels(width)
    this.spawnTile()
    this.spawnTile()
    this.renderTiles()

    inputManager.setControlProfile(CONTROL_PROFILES.learnDpad)
    this.cleanupInput = inputManager.onInput((action) => {
      if (action === GameAction.BACK) return this.leave()
      if (this.finished) {
        if (action === GameAction.CONFIRM) this.scene.restart()
        return
      }
      if (action === GameAction.LEFT) this.move('left')
      if (action === GameAction.RIGHT) this.move('right')
      if (action === GameAction.UP) this.move('up')
      if (action === GameAction.DOWN) this.move('down')
    })
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => { this.swipeStart = new Phaser.Math.Vector2(p.x, p.y) })
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.swipeStart || this.finished) return
      const dx = p.x - this.swipeStart.x
      const dy = p.y - this.swipeStart.y
      this.swipeStart = null
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return
      if (Math.abs(dx) > Math.abs(dy)) this.move(dx > 0 ? 'right' : 'left')
      else this.move(dy > 0 ? 'down' : 'up')
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })
    this.cameras.main.fadeIn(220)
    audioManager.speak('Swipe to slide the numbers. Two same numbers add together!')
  }

  private drawBoard() {
    const g = this.add.graphics()
    g.fillStyle(0x2B2350, 0.22)
    g.fillRoundedRect(this.boardX + 6, this.boardY + 12, BOARD, BOARD, 30)
    g.fillStyle(0x6D5BD0, 1)
    g.fillRoundedRect(this.boardX, this.boardY, BOARD, BOARD, 30)
    g.fillStyle(0xFFFFFF, 0.16)
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const { x, y } = this.cellPosition(r, c)
        g.fillRoundedRect(x - TILE / 2, y - TILE / 2, TILE, TILE, 20)
      }
    }
  }

  private drawSidePanels(width: number) {
    // Left: stats.
    this.add.text(150, 160, 'Goal', textStyle(24, '#FFFFFF')).setOrigin(0.5)
    this.add.text(150, 205, '🎯 64', { ...textStyle(44, '#FFFFFF'), stroke: '#A855F7', strokeThickness: 8 }).setOrigin(0.5)
    this.bestText = addStatChip(this, 150, 290, 'Best: 2', 0xFFF4C2)
    this.movesText = addStatChip(this, 150, 350, 'Moves: 0')
    this.add.text(150, 430, 'Swipe or use\narrow keys ⬅️➡️', { ...textStyle(18, '#FFFFFF'), align: 'center' }).setOrigin(0.5)

    // Right: the doubling ladder, lights up as you discover each sum.
    const x = width - 150
    this.add.text(x, 150, 'Number ladder', textStyle(22, '#FFFFFF')).setOrigin(0.5)
    ;[4, 8, 16, 32, 64].forEach((sum, i) => {
      const half = sum / 2
      const t = this.add.text(x, 195 + i * 52, `${half} + ${half} = ${sum}`, {
        ...textStyle(22, '#FFFFFF'),
        backgroundColor: '#00000033',
        padding: { left: 14, right: 14, top: 4, bottom: 4 },
      }).setOrigin(0.5).setAlpha(0.45)
      this.ladder.push(t)
    })
  }

  private cellPosition(row: number, col: number) {
    return {
      x: this.boardX + GAP + col * (TILE + GAP) + TILE / 2,
      y: this.boardY + GAP + row * (TILE + GAP) + TILE / 2,
    }
  }

  private spawnTile() {
    const empty: Array<[number, number]> = []
    this.grid.forEach((row, r) => row.forEach((v, c) => { if (v === 0) empty.push([r, c]) }))
    if (empty.length === 0) return null
    const [r, c] = Phaser.Utils.Array.GetRandom(empty)
    this.grid[r][c] = Math.random() < 0.85 ? 2 : 4
    return [r, c] as [number, number]
  }

  /** Slide one line towards index 0. Returns the new line and the sums that were made. */
  private slideLine(line: number[]) {
    const values = line.filter((v) => v !== 0)
    const result: number[] = []
    const merged: number[] = []
    const mergedAt: number[] = []
    for (let i = 0; i < values.length; i++) {
      if (values[i] === values[i + 1]) {
        mergedAt.push(result.length)
        result.push(values[i] * 2)
        merged.push(values[i] * 2)
        i++
      } else {
        result.push(values[i])
      }
    }
    while (result.length < SIZE) result.push(0)
    return { result, merged, mergedAt }
  }

  private move(direction: Direction) {
    const before = JSON.stringify(this.grid)
    const sums: number[] = []
    const mergedCells: Array<[number, number]> = []
    for (let i = 0; i < SIZE; i++) {
      // Read the line so that index 0 is the side we slide towards.
      const cells: Array<[number, number]> = []
      for (let j = 0; j < SIZE; j++) {
        if (direction === 'left') cells.push([i, j])
        if (direction === 'right') cells.push([i, SIZE - 1 - j])
        if (direction === 'up') cells.push([j, i])
        if (direction === 'down') cells.push([SIZE - 1 - j, i])
      }
      const { result, merged, mergedAt } = this.slideLine(cells.map(([r, c]) => this.grid[r][c]))
      cells.forEach(([r, c], k) => {
        this.grid[r][c] = result[k]
        if (mergedAt.includes(k)) mergedCells.push([r, c])
      })
      sums.push(...merged)
    }
    if (JSON.stringify(this.grid) === before) {
      audioManager.playEffect('hit')
      this.cameras.main.shake(80, 0.003)
      return
    }

    this.moves++
    this.movesText.setText(`Moves: ${this.moves}`)
    const spawned = this.spawnTile()
    this.renderTiles(mergedCells, spawned)

    if (sums.length > 0) {
      const biggest = Math.max(...sums)
      audioManager.playEffect(biggest >= 16 ? 'success' : 'collect')
      this.lastPop?.destroy()
      this.lastPop = popHype(this, this.scale.width / 2, this.boardY + BOARD / 2, `${biggest / 2} + ${biggest / 2} = ${biggest}!`, '#FFFFFF', 40)
      sums.forEach((sum) => this.learnSum(sum))
      if (biggest > this.best) {
        this.best = biggest
        this.bestText.setText(`Best: ${this.best}`)
        if (biggest >= 8) audioManager.speak(`${NUMBER_WORDS[biggest / 2] ?? biggest / 2} plus ${NUMBER_WORDS[biggest / 2] ?? biggest / 2} is ${NUMBER_WORDS[biggest] ?? biggest}!`)
      }
    } else {
      audioManager.playEffect('move')
    }

    if (this.best >= GOAL) {
      this.time.delayedCall(500, () => this.finish(true))
    } else if (!this.canMove()) {
      this.time.delayedCall(500, () => this.finish(false))
    }
  }

  private learnSum(sum: number) {
    if (this.sumsLearned.has(sum)) return
    this.sumsLearned.add(sum)
    const index = [4, 8, 16, 32, 64].indexOf(sum)
    if (index < 0) return
    const label = this.ladder[index]
    label.setAlpha(1).setBackgroundColor('#22C55E')
    this.tweens.add({ targets: label, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.easeOut' })
  }

  private canMove() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = this.grid[r][c]
        if (v === 0) return true
        if (c < SIZE - 1 && this.grid[r][c + 1] === v) return true
        if (r < SIZE - 1 && this.grid[r + 1][c] === v) return true
      }
    }
    return false
  }

  private renderTiles(merged: Array<[number, number]> = [], spawned: [number, number] | null = null) {
    this.tiles.forEach((t) => t.destroy())
    this.tiles = []
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const value = this.grid[r][c]
        if (!value) continue
        const { x, y } = this.cellPosition(r, c)
        const color = TILE_COLORS[value] ?? 0x2B2350
        const tile = this.add.container(x, y)
        const g = this.add.graphics()
        g.fillStyle(0x000000, 0.18)
        g.fillRoundedRect(-TILE / 2, -TILE / 2 + 6, TILE, TILE, 20)
        g.fillStyle(color, 1)
        g.fillRoundedRect(-TILE / 2, -TILE / 2, TILE, TILE, 20)
        g.fillStyle(0xFFFFFF, 0.28)
        g.fillRoundedRect(-TILE / 2 + 10, -TILE / 2 + 8, TILE - 20, 18, 9)
        const text = this.add.text(0, 2, String(value), {
          ...textStyle(value >= 100 ? 40 : 50, '#FFFFFF'),
          stroke: '#2B2350',
          strokeThickness: 6,
        }).setOrigin(0.5)
        tile.add([g, text])
        this.tiles.push(tile)
        if (merged.some(([mr, mc]) => mr === r && mc === c)) {
          tile.setScale(1.25)
          this.tweens.add({ targets: tile, scale: 1, duration: 200, ease: 'Back.easeOut' })
        } else if (spawned && spawned[0] === r && spawned[1] === c) {
          tile.setScale(0)
          this.tweens.add({ targets: tile, scale: 1, duration: 220, delay: 60, ease: 'Back.easeOut' })
        }
      }
    }
  }

  private finish(won: boolean) {
    if (this.finished) return
    this.finished = true
    const stars = won ? 3 : this.best >= 32 ? 2 : 1
    showResultPanel(this, {
      stars,
      title: won ? 'You made 64! Maths star! 🏆' : `Great try! Best tile: ${this.best}`,
      detail: `${this.moves} moves · ${this.sumsLearned.size} new sums learned`,
      color: 0xA855F7,
      speech: won ? 'Wow! You made sixty four! You are a maths superstar!' : 'Great adding! Try again to reach sixty four!',
      resultProfile: CONTROL_PROFILES.learnResult,
      onExit: () => this.leave(),
    })
  }

  private leave() {
    this.scene.start('RelaxationHubScene')
  }
}
