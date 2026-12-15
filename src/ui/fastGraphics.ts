import Phaser from 'phaser'

// Phaser draws every arc with 100 points, whatever its size, and works them all out again on every frame.
// A rounded card is 400 points, so busy menus ran at a few frames per second on cheap phones.
// Here the number of points follows the size of the arc. The curve stays within MAX_ERROR pixels of a true one.

const MAX_ERROR = 0.2
const MAX_SEGMENTS = 100
const FULL_TURN = Math.PI * 2

/** How far the arc turns, using the same rules as Phaser and the browser canvas. */
function arcSweep(startAngle: number, endAngle: number, anticlockwise: boolean) {
  const sweep = endAngle - startAngle
  if (anticlockwise) {
    if (sweep < -FULL_TURN) return -FULL_TURN
    return sweep > 0 ? -FULL_TURN + (sweep % FULL_TURN) : sweep
  }
  if (sweep > FULL_TURN) return FULL_TURN
  return sweep < 0 ? FULL_TURN + (sweep % FULL_TURN) : sweep
}

function segmentCount(radius: number, sweep: number) {
  const size = Math.max(Math.abs(radius), 1)
  const step = 2 * Math.acos(1 - MAX_ERROR / size)
  return Phaser.Math.Clamp(Math.ceil(Math.abs(sweep) / step), 2, MAX_SEGMENTS)
}

export function installFastGraphics() {
  Phaser.GameObjects.Graphics.prototype.arc = function (x, y, radius, startAngle, endAngle, anticlockwise = false, overshoot = 0) {
    const sweep = arcSweep(startAngle, endAngle, anticlockwise)
    const segments = segmentCount(radius, sweep)
    for (let i = 0; i <= segments; i++) {
      const angle = startAngle + sweep * (i / segments) * (1 + overshoot)
      this.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius)
    }
    return this
  }
}
