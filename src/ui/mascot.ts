import Phaser from 'phaser'
import { textStyle } from './theme'
import { stage } from './stage'

// "Tara" – a glowing little star who guides children around the app.
// Drawn entirely with Phaser graphics, so no image assets are needed.

export interface Tara {
  container: Phaser.GameObjects.Container
  say: (message: string, duration?: number) => void
  hop: (x: number, y: number, onLand?: () => void) => void
  cheer: () => void
  destroy: () => void
}

function starPoints(radiusOuter: number, radiusInner: number, points = 5, offsetY = 0) {
  const result: Phaser.Math.Vector2[] = []
  const step = Math.PI / points
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? radiusOuter : radiusInner
    const angle = i * step - Math.PI / 2
    result.push(new Phaser.Math.Vector2(Math.cos(angle) * r, Math.sin(angle) * r + offsetY))
  }
  return result
}

export function createTara(scene: Phaser.Scene, x: number, y: number, size = 1): Tara {
  const container = scene.add.container(x, y).setDepth(40)
  const body = scene.add.container(0, 0)

  // Soft pulsing glow.
  const glow = scene.add.circle(0, 4, 66, 0xFFF3A3, 0.35)
  scene.tweens.add({ targets: glow, scale: { from: 0.9, to: 1.15 }, alpha: { from: 0.25, to: 0.5 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })

  const shape = scene.add.graphics()
  shape.fillStyle(0x2B2350, 0.15)
  shape.fillPoints(starPoints(60, 30, 5, 8), true)
  shape.fillStyle(0xF59E0B, 1)
  shape.fillPoints(starPoints(60, 30, 5, 3), true)
  shape.fillStyle(0xFFD23F, 1)
  shape.fillPoints(starPoints(58, 29), true)
  shape.fillStyle(0xFFE98A, 1)
  shape.fillPoints(starPoints(40, 20, 5, -4), true)
  shape.fillStyle(0xFFFFFF, 0.7)
  shape.fillCircle(-14, -26, 6)

  // Face.
  const cheeks = scene.add.graphics()
  cheeks.fillStyle(0xFF7AA8, 0.75)
  cheeks.fillEllipse(-22, 12, 14, 9)
  cheeks.fillEllipse(22, 12, 14, 9)

  const eyes = scene.add.container(0, 0)
  const eyeG = scene.add.graphics()
  eyeG.fillStyle(0x2B2350, 1)
  eyeG.fillEllipse(-12, 0, 11, 15)
  eyeG.fillEllipse(12, 0, 11, 15)
  eyeG.fillStyle(0xFFFFFF, 1)
  eyeG.fillCircle(-10, -3, 3)
  eyeG.fillCircle(14, -3, 3)
  eyes.add(eyeG)

  const smile = scene.add.graphics()
  smile.lineStyle(4, 0x2B2350, 1)
  smile.beginPath()
  smile.arc(0, 8, 10, Phaser.Math.DegToRad(20), Phaser.Math.DegToRad(160))
  smile.strokePath()

  body.add([glow, shape, cheeks, eyes, smile])
  container.add(body)
  container.setScale(size)

  // Idle: gentle float + slow sway, and a blink every few seconds.
  scene.tweens.add({ targets: body, y: -8, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
  scene.tweens.add({ targets: body, angle: { from: -6, to: 6 }, duration: 1700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
  const blink = scene.time.addEvent({
    delay: 2800,
    loop: true,
    callback: () => scene.tweens.add({ targets: eyes, scaleY: 0.1, duration: 80, yoyo: true }),
  })

  let bubble: Phaser.GameObjects.Container | null = null
  let bubbleTimer: Phaser.Time.TimerEvent | null = null

  const say = (message: string, duration = 3200) => {
    bubble?.destroy()
    bubbleTimer?.remove()
    const text = scene.add.text(0, 0, message, {
      ...textStyle(19, '#2B2350'),
      align: 'center',
      wordWrap: { width: 250 },
    }).setOrigin(0.5)
    const w = Math.max(120, text.width + 36)
    const h = text.height + 26
    // Above Tara if there is room, otherwise beside her (on the side with more space).
    const above = container.y - 70 * size - h - 18 > 8
    const toRight = container.x < stage(scene).width / 2
    const g = scene.add.graphics()
    g.fillStyle(0x2B2350, 0.18)
    g.fillRoundedRect(-w / 2 + 3, -h / 2 + 6, w, h, 18)
    g.fillStyle(0xFFFFFF, 1)
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 18)
    if (above) g.fillTriangle(-12, h / 2 - 2, 12, h / 2 - 2, 0, h / 2 + 16)
    else if (toRight) g.fillTriangle(-w / 2 + 2, -10, -w / 2 + 2, 10, -w / 2 - 16, 0)
    else g.fillTriangle(w / 2 - 2, -10, w / 2 - 2, 10, w / 2 + 16, 0)
    g.lineStyle(3, 0xFFD23F, 1)
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 18)
    let localX: number
    let localY: number
    if (above) {
      // Keep the bubble inside the screen horizontally.
      const shift = Phaser.Math.Clamp(container.x, w / 2 + 10, stage(scene).width - w / 2 - 10) - container.x
      localX = shift
      localY = -70 * size - h / 2 - 16
    } else {
      localX = (toRight ? 1 : -1) * (68 * size + w / 2 + 18)
      localY = Math.max(0, h / 2 + 10 - container.y)
    }
    bubble = scene.add.container(localX / size, localY / size, [g, text]).setScale(0.3 / size)
    container.add(bubble)
    scene.tweens.add({ targets: bubble, scale: 1 / size, duration: 260, ease: 'Back.easeOut' })
    bubbleTimer = scene.time.delayedCall(duration, () => {
      const current = bubble
      if (!current) return
      scene.tweens.add({ targets: current, alpha: 0, scale: 0.4 / size, duration: 200, onComplete: () => current.destroy() })
      bubble = null
    })
  }

  let hopTween: Phaser.Tweens.Tween | null = null
  const hop = (tx: number, ty: number, onLand?: () => void) => {
    hopTween?.stop()
    const sx = container.x
    const sy = container.y
    const height = 90 + Math.abs(tx - sx) * 0.15
    const progress = { t: 0 }
    hopTween = scene.tweens.add({
      targets: progress,
      t: 1,
      duration: 620,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        container.x = Phaser.Math.Linear(sx, tx, progress.t)
        container.y = Phaser.Math.Linear(sy, ty, progress.t) - Math.sin(Math.PI * progress.t) * height
        container.angle = (tx > sx ? 1 : -1) * Math.sin(Math.PI * progress.t) * 20
      },
      onComplete: () => {
        container.angle = 0
        // Squash on landing.
        scene.tweens.add({ targets: container, scaleX: size * 1.18, scaleY: size * 0.82, duration: 90, yoyo: true })
        onLand?.()
      },
    })
  }

  const cheer = () => {
    scene.tweens.add({ targets: container, angle: 360, duration: 600, ease: 'Cubic.easeOut', onComplete: () => container.setAngle(0) })
    scene.tweens.add({ targets: container, y: container.y - 40, duration: 300, yoyo: true, ease: 'Quad.easeOut' })
  }

  const destroy = () => {
    blink.remove()
    bubbleTimer?.remove()
    container.destroy()
  }

  return { container, say, hop, cheer, destroy }
}
