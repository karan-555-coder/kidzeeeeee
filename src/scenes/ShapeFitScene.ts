import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { stage } from '../ui/stage'
import { shade, SKIES } from '../ui/theme'
import { TINY_COLORS, TinyGameScene, type TinyTarget } from './TinyGameScene'

// Shape Fit: drag each shape into the matching hole. Tapping a shape and then a hole works too.

const SHAPES = ['circle', 'square', 'triangle', 'star', 'heart', 'diamond'] as const
type Shape = typeof SHAPES[number]

const SHAPES_PER_ROUND = [3, 3, 4, 4, 5]
const SIZE = 62
const SNAP_DISTANCE = 110

interface Piece {
  shape: Shape
  target: TinyTarget
  home: { x: number; y: number }
}

function drawShape(g: Phaser.GameObjects.Graphics, shape: Shape, size: number, color: number, alpha = 1, offsetY = 0) {
  g.fillStyle(color, alpha)
  const polygon = (points: Array<[number, number]>) => g.fillPoints(points.map(([x, y]) => new Phaser.Math.Vector2(x * size, y * size + offsetY)), true)
  if (shape === 'circle') g.fillCircle(0, offsetY, size * 0.92)
  if (shape === 'square') g.fillRoundedRect(-size * 0.84, -size * 0.84 + offsetY, size * 1.68, size * 1.68, 12)
  if (shape === 'triangle') polygon([[0, -0.95], [1, 0.8], [-1, 0.8]])
  if (shape === 'diamond') polygon([[0, -1.05], [0.78, 0], [0, 1.05], [-0.78, 0]])
  if (shape === 'star') {
    polygon(Array.from({ length: 10 }, (_, i): [number, number] => {
      const radius = i % 2 === 0 ? 1.08 : 0.5
      const angle = (i * Math.PI) / 5 - Math.PI / 2
      return [Math.cos(angle) * radius, Math.sin(angle) * radius]
    }))
  }
  if (shape === 'heart') {
    polygon(Array.from({ length: 40 }, (_, i): [number, number] => {
      const t = (i / 40) * Math.PI * 2
      return [Math.sin(t) ** 3, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 15.5]
    }))
  }
}

export class ShapeFitScene extends TinyGameScene {
  private pieces: Piece[] = []
  private holes: Array<{ shape: Shape; target: TinyTarget }> = []
  private picked: Piece | null = null

  constructor() {
    super({ key: 'ShapeFitScene' })
  }

  create() {
    this.setup({
      title: 'Shape Fit 🔷',
      sky: SKIES.dream,
      color: 0x0EA5E9,
      rounds: SHAPES_PER_ROUND.length,
      resultTitle: 'Shape star! 🔷',
      resultDetail: 'Every shape found its home',
      controls: CONTROL_PROFILES.shapePlay,
      home: { scene: 'RelaxationHubScene', label: 'Play Zone' },
    })
  }

  protected beginRound() {
    const amount = SHAPES_PER_ROUND[this.round]
    const shapes = Phaser.Utils.Array.Shuffle([...SHAPES]).slice(0, amount)
    const pieceOrder = Phaser.Utils.Array.Shuffle([...shapes])
    const { width, portrait } = stage(this)
    const perRow = portrait ? 3 : amount
    const spot = (i: number, firstY: number) => {
      const row = Math.floor(i / perRow)
      const inRow = Math.min(perRow, amount - row * perRow)
      return { x: width / 2 + ((i % perRow) - (inRow - 1) / 2) * (portrait ? 222 : 210), y: firstY + row * 210 }
    }
    const holeY = portrait ? (amount > 3 ? 390 : 470) : 310
    const pieceY = portrait ? (amount > 3 ? 860 : 900) : 560
    this.picked = null
    this.setPrompt('Put every shape in its hole!')

    this.pieces = pieceOrder.map((shape, i) => {
      const color = TINY_COLORS[i % TINY_COLORS.length]
      const home = spot(i, pieceY)
      const g = this.add.graphics()
      drawShape(g, shape, SIZE, shade(color, -0.3), 1, 7)
      drawShape(g, shape, SIZE, color)
      const container = this.add.container(home.x, home.y, [g])
      const piece: Piece = { shape, home, target: this.addTarget(container, 80, () => this.pick(piece)) }
      this.makeDraggable(piece)
      container.setScale(0)
      this.tweens.add({ targets: container, scale: 1, delay: i * 80, duration: 320, ease: 'Back.easeOut' })
      return piece
    })

    this.holes = shapes.map((shape, i) => {
      const g = this.add.graphics()
      g.fillStyle(0x2B2350, 0.15)
      g.fillRoundedRect(-92, -84, 184, 184, 34)
      g.fillStyle(0xFFFFFF, 1)
      g.fillRoundedRect(-92, -92, 184, 184, 34)
      drawShape(g, shape, SIZE + 7, 0x4C3F7A, 0.75)
      const { x, y } = spot(i, holeY)
      const container = this.add.container(x, y, [g])
      const target = this.addTarget(container, 92, () => {
        if (this.picked) this.drop(this.picked, shape)
      })
      return { shape, target }
    })
    // Pieces are drawn last, so they slide over the holes while being dragged.
    this.pieces.forEach(({ target }) => this.layer.bringToTop(target.container))
  }

  private makeDraggable(piece: Piece) {
    const { container } = piece.target
    const hit = container.last as Phaser.GameObjects.Arc
    this.input.setDraggable(hit)
    hit.on('drag', (pointer: Phaser.Input.Pointer) => {
      if (!piece.target.enabled || this.finished) return
      this.tweens.killTweensOf(container)
      container.setScale(1.12).setPosition(pointer.worldX, pointer.worldY)
    })
    hit.on('dragend', () => {
      if (!piece.target.enabled) return
      const near = this.holes.find(({ target }) => Phaser.Math.Distance.BetweenPoints(target.container, container) < SNAP_DISTANCE)
      if (near) this.drop(piece, near.shape)
      else this.sendHome(piece)
    })
  }

  private pick(piece: Piece) {
    this.picked = piece
    audioManager.playEffect('tap')
    audioManager.speak(piece.shape)
    this.layer.bringToTop(piece.target.container)
    this.pieces.forEach((other) => {
      if (other.target.enabled) this.tweens.add({ targets: other.target.container, scale: other === piece ? 1.15 : 1, duration: 120 })
    })
  }

  private sendHome(piece: Piece) {
    this.tweens.add({ targets: piece.target.container, ...piece.home, scale: 1, duration: 300, ease: 'Back.easeOut' })
  }

  private drop(piece: Piece, shape: Shape) {
    this.picked = null
    const hole = this.holes.find((candidate) => candidate.shape === shape)
    if (!hole) return
    if (piece.shape !== shape) {
      this.mistakes++
      audioManager.playEffect('wrong')
      audioManager.speak(`That hole is a ${shape}. Where does the ${piece.shape} go?`)
      this.sendHome(piece)
      return
    }
    piece.target.enabled = false
    hole.target.enabled = false
    const { x, y } = hole.target.container
    this.tweens.add({ targets: piece.target.container, x, y, scale: 1, duration: 220, ease: 'Back.easeOut' })
    if (this.pieces.some(({ target }) => target.enabled)) {
      audioManager.playEffect('collect')
      audioManager.speak(`${piece.shape}! Good job!`)
      return
    }
    this.answer(piece.target, true, () => {
      audioManager.speak('All the shapes fit! Hooray!')
      this.completeRound(2000)
    }, () => undefined)
  }
}
