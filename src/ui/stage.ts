import Phaser from 'phaser'
import { inputManager } from '../input/InputManager'

// Fits the game to any screen. Every scene is laid out in a box of 1280 x 720 (wide) or 720 x 1280 (upright).
// The box is made as large as the screen allows, and the canvas grows past it so backgrounds reach every edge.

const LONG = 1280
const SHORT = 720

export interface Stage {
  /** Size of the layout box. It starts at 0, 0 and is always fully visible. */
  width: number
  height: number
  portrait: boolean
  /** Edges of the visible screen, at or outside the box. */
  left: number
  top: number
  right: number
  bottom: number
  fullWidth: number
  fullHeight: number
}

/** Larger than any screen: for overlays that must always cover everything. */
export const COVER = 6000

/** Start again in the new shape without losing anything, because progress is kept in the store or there is none. */
const ALWAYS_REFIT = new Set([
  'IntroScene', 'AdventureMapScene', 'RelaxationHubScene', 'TinyHubScene', 'LearningHubScene', 'CompanionScene',
  'MathGardenScene', 'ForestCompareScene', 'SoundHarborScene', 'RewardScene',
])
/** The on-screen joystick or arrows sit under these games, so all the spare height goes to the bottom. */
const CONTROLS_BELOW = new Set(['ThunderFlightScene', 'RainbowBlocksScene', 'TinyRaceScene'])

/** A game that can continue after the screen is turned returns its progress here, or null if it cannot right now. */
export interface Refittable {
  carryOver: () => unknown
}

let game: Phaser.Game | null = null
let current: Phaser.Scene | null = null
let portrait = false
let touched = false
let carried: { key: string; data: unknown } | null = null
let wrongShape = false
let refitTimer = 0
let sizeChangedSinceRefit = false
const shapeListeners = new Set<(wrong: boolean) => void>()

export function stage(scene: Phaser.Scene): Stage {
  const { width: fullWidth, height: fullHeight } = scene.scale
  const width = portrait ? SHORT : LONG
  const height = portrait ? LONG : SHORT
  const above = !portrait ? 0.5 : CONTROLS_BELOW.has(scene.scene.key) ? 0 : 0.35
  const left = -Math.round((fullWidth - width) / 2)
  const top = -Math.round((fullHeight - height) * above)
  return { width, height, portrait, left, top, right: left + fullWidth, bottom: top + fullHeight, fullWidth, fullHeight }
}

/** Draws now, and again whenever the visible area changes while the scene is open. */
export function onStage(scene: Phaser.Scene, draw: (area: Stage) => void) {
  const redraw = () => draw(stage(scene))
  redraw()
  scene.events.on('stage-resize', redraw)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('stage-resize', redraw))
}

/** Progress saved by the same game just before it was laid out again. Can be read once. */
export function takeCarried<T>(scene: Phaser.Scene): T | null {
  if (carried?.key !== scene.scene.key) return null
  const { data } = carried
  carried = null
  return data as T
}

/** Tells whether the open game is still laid out for the other way of holding the device. */
export function onWrongShape(listener: (wrong: boolean) => void) {
  shapeListeners.add(listener)
  listener(wrongShape)
  return () => { shapeListeners.delete(listener) }
}

function setWrongShape(value: boolean) {
  if (value === wrongShape) return
  wrongShape = value
  shapeListeners.forEach((listener) => listener(value))
}

function screenIsPortrait() {
  if (!game) return false
  const { width, height } = game.scale.parentSize
  return height > width
}

/** Matches the canvas to the screen. Returns whether its size changed. */
function fitCanvas() {
  if (!game) return false
  const { width, height } = game.scale.parentSize
  if (width < 1 || height < 1) return false
  const scale = Math.min(width / (portrait ? SHORT : LONG), height / (portrait ? LONG : SHORT))
  const fullWidth = Math.round(width / scale)
  const fullHeight = Math.round(height / scale)
  const changed = Math.abs(fullWidth - game.scale.width) > 1 || Math.abs(fullHeight - game.scale.height) > 1
  if (changed) game.scale.setGameSize(fullWidth, fullHeight)
  if (current?.cameras?.main) {
    const { left, top } = stage(current)
    current.cameras.main.setScroll(left, top)
  }
  return changed
}

function beginScene(scene: Phaser.Scene) {
  current = scene
  // A game that carries on after a turn still has progress to keep at the next one.
  touched = carried?.key === scene.scene.key
  portrait = screenIsPortrait()
  setWrongShape(false)
  fitCanvas()
}

/** Lays the open game out again for the current screen, starting it over. */
export function refitNow() {
  if (current) current.scene.restart()
}

function refitIfPossible(sizeChanged: boolean) {
  const scene = current
  if (!scene?.scene.isActive()) return
  const { key } = scene.scene
  const turned = screenIsPortrait() !== portrait
  if (!turned && !(sizeChanged && ALWAYS_REFIT.has(key))) return setWrongShape(false)
  if (ALWAYS_REFIT.has(key) || !touched) return refitNow()
  const data = (scene as Phaser.Scene & Partial<Refittable>).carryOver?.()
  if (!data) return setWrongShape(true)
  carried = { key, data }
  refitNow()
}

/** Call whenever the space for the game may have changed. */
export function handleScreenChange() {
  if (!game) return
  if (fitCanvas()) {
    current?.events.emit('stage-resize')
    sizeChangedSinceRefit = true
  }
  // Phones report a few in-between sizes while they turn. Wait for the last one.
  window.clearTimeout(refitTimer)
  refitTimer = window.setTimeout(() => {
    const changed = sizeChangedSinceRefit
    sizeChangedSinceRefit = false
    refitIfPossible(changed)
  }, 140)
}

export function installStage(newGame: Phaser.Game) {
  game = newGame
  const markTouched = () => { touched = true }
  newGame.canvas.addEventListener('pointerdown', markTouched)
  const stopListening = inputManager.onInput(markTouched)
  newGame.scene.scenes.forEach((scene) => {
    scene.sys.events.on(Phaser.Scenes.Events.START, () => beginScene(scene))
    if (scene.scene.isActive()) beginScene(scene)
  })
  newGame.events.once(Phaser.Core.Events.DESTROY, () => {
    window.clearTimeout(refitTimer)
    stopListening()
    game = null
    current = null
  })
}
