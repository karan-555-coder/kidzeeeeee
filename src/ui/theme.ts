import Phaser from 'phaser'
import { onStage, stage } from './stage'

// Shared look-and-feel for every screen: one rounded, playful font,
// a bright candy palette, dreamy gradient skies and bouncy rounded cards.

export const FONT = '"Baloo 2", Nunito, "Segoe UI", Arial, sans-serif'

export const PALETTE = {
  ink: '#2B2350',
  inkSoft: '#6B6390',
  saffron: 0xFF9F1C,
  pink: 0xFF4F9A,
  purple: 0x8B5CF6,
  teal: 0x14B8A6,
  sky: 0x38BDF8,
  lime: 0x84CC16,
  white: 0xFFFFFF,
}

export function hex(color: number) {
  return `#${color.toString(16).padStart(6, '0')}`
}

export function textStyle(size: number, color: string = PALETTE.ink, bold = true): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontSize: `${size}px`, color, fontFamily: FONT, fontStyle: bold ? 'bold' : 'normal' }
}

/** Lighten (amount > 0) or darken (amount < 0) a color. */
export function shade(color: number, amount: number) {
  const c = Phaser.Display.Color.IntegerToColor(color)
  const mix = (v: number) => Phaser.Math.Clamp(Math.round(amount >= 0 ? v + (255 - v) * amount : v * (1 + amount)), 0, 255)
  return Phaser.Display.Color.GetColor(mix(c.red), mix(c.green), mix(c.blue))
}

export interface SkyTheme {
  top: number
  bottom: number
  blobs: number[]
  hills?: number[]
}

export const SKIES: Record<'dream' | 'sunny' | 'candy' | 'neon' | 'mint', SkyTheme> = {
  dream: { top: 0x8EC5FF, bottom: 0xFFE3F3, blobs: [0xFFFFFF, 0xFFD6F0, 0xD9E8FF], hills: [0x9BE5B4, 0x6FD39A] },
  sunny: { top: 0xFFD27A, bottom: 0xFFF6E0, blobs: [0xFFFFFF, 0xFFE8B0, 0xFFD0A8], hills: [0xB8E986, 0x8FD46B] },
  candy: { top: 0xC4B5FD, bottom: 0xFFE4F1, blobs: [0xFFFFFF, 0xF9C6FF, 0xC7E9FF], hills: [0xA7F3D0, 0x86E3B9] },
  neon: { top: 0x2E1065, bottom: 0x9D174D, blobs: [0xF472B6, 0x22D3EE, 0xA78BFA] },
  mint: { top: 0x7DD3FC, bottom: 0xE0FFF4, blobs: [0xFFFFFF, 0xC8F7E1, 0xD7EEFF], hills: [0x86EFAC, 0x4ADE80] },
}

/** Gradient sky, softly floating bubbles, twinkles and rolling hills. */
export function drawSky(scene: Phaser.Scene, theme: SkyTheme, options: { hills?: boolean; sparkles?: boolean } = {}) {
  const { left, top, right, bottom, fullWidth, fullHeight } = stage(scene)
  const sky = scene.add.graphics().setDepth(-20)
  onStage(scene, (area) => {
    sky.clear()
    sky.fillGradientStyle(theme.top, theme.top, theme.bottom, theme.bottom, 1)
    sky.fillRect(area.left, area.top, area.fullWidth, area.fullHeight)
  })

  // Big soft bubbles drifting slowly up and down.
  const spots = [
    { x: 0.08, y: 0.22, r: 90 }, { x: 0.92, y: 0.18, r: 120 }, { x: 0.78, y: 0.72, r: 70 },
    { x: 0.2, y: 0.78, r: 60 }, { x: 0.5, y: 0.12, r: 46 }, { x: 0.36, y: 0.36, r: 28 },
  ]
  spots.forEach((spot, index) => {
    const blob = scene.add.circle(left + fullWidth * spot.x, top + fullHeight * spot.y, spot.r, theme.blobs[index % theme.blobs.length], 0.35)
      .setDepth(-19)
    scene.tweens.add({
      targets: blob,
      y: blob.y + (index % 2 === 0 ? 16 : -16),
      scale: { from: 1, to: 1.08 },
      duration: 2600 + index * 300,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
  })

  if (options.sparkles !== false) {
    for (let i = 0; i < 14; i++) {
      const star = scene.add.text(Phaser.Math.Between(left + 20, right - 20), Phaser.Math.Between(top + 20, bottom - 140),
        Phaser.Utils.Array.GetRandom(['✦', '✧', '⋆']),
        { fontSize: `${Phaser.Math.Between(12, 24)}px`, color: '#FFFFFF', fontFamily: FONT })
        .setOrigin(0.5).setAlpha(0.2).setDepth(-18)
      scene.tweens.add({
        targets: star,
        alpha: { from: 0.15, to: 0.9 },
        duration: Phaser.Math.Between(900, 2200),
        delay: Phaser.Math.Between(0, 2000),
        yoyo: true,
        repeat: -1,
      })
    }
  }

  if (options.hills !== false && theme.hills) {
    const hills = scene.add.graphics().setDepth(-17)
    hills.fillStyle(theme.hills[0], 1)
    hills.fillEllipse(left + fullWidth * 0.22, bottom + 70, fullWidth * 0.8, 260)
    hills.fillStyle(theme.hills[1], 1)
    hills.fillEllipse(left + fullWidth * 0.82, bottom + 95, fullWidth * 0.75, 260)
  }
}

/** Big chunky title with an outline and shadow, gently bobbing. */
export function addTitle(scene: Phaser.Scene, x: number, y: number, label: string, color = '#FFFFFF', size = 54) {
  const title = scene.add.text(x, y, label, {
    ...textStyle(size, color),
    stroke: '#2B2350',
    strokeThickness: 8,
    shadow: { offsetX: 0, offsetY: 6, color: 'rgba(43,35,80,0.35)', blur: 0, fill: true, stroke: true },
  }).setOrigin(0.5)
  scene.tweens.add({ targets: title, y: y - 4, duration: 1600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
  return title
}

export function addSubtitle(scene: Phaser.Scene, x: number, y: number, label: string, color = '#FFFFFF') {
  return scene.add.text(x, y, label, {
    ...textStyle(22, color),
    shadow: { offsetX: 0, offsetY: 2, color: 'rgba(43,35,80,0.55)', blur: 4, fill: true },
  }).setOrigin(0.5)
}

export interface CandyCard {
  container: Phaser.GameObjects.Container
  hit: Phaser.GameObjects.Rectangle
  setSelected: (selected: boolean) => void
}

/**
 * A rounded "candy" card: drop shadow, white body, optional colored header band,
 * glowing selection ring and a springy press animation.
 */
export function createCandyCard(scene: Phaser.Scene, x: number, y: number, w: number, h: number, color: number, onPress: () => void, band = 0): CandyCard {
  const container = scene.add.container(x, y)
  const radius = 28

  const glow = scene.add.graphics()
  glow.lineStyle(8, 0xFFFFFF, 1)
  glow.strokeRoundedRect(-w / 2 - 10, -h / 2 - 10, w + 20, h + 26, radius + 8)
  glow.lineStyle(4, color, 1)
  glow.strokeRoundedRect(-w / 2 - 14, -h / 2 - 14, w + 28, h + 34, radius + 10)
  glow.setAlpha(0)

  const body = scene.add.graphics()
  body.fillStyle(0x2B2350, 0.16)
  body.fillRoundedRect(-w / 2 + 4, -h / 2 + 14, w, h, radius)
  body.fillStyle(shade(color, -0.2), 1)
  body.fillRoundedRect(-w / 2, -h / 2 + 7, w, h, radius)
  body.fillStyle(0xFFFFFF, 1)
  body.fillRoundedRect(-w / 2, -h / 2, w, h, radius)
  if (band > 0) {
    body.fillStyle(color, 1)
    body.fillRoundedRect(-w / 2, -h / 2, w, band, { tl: radius, tr: radius, bl: 0, br: 0 })
    body.fillStyle(0xFFFFFF, 0.22)
    body.fillCircle(w / 2 - 42, -h / 2 + 20, 26)
    body.fillCircle(-w / 2 + 34, -h / 2 + band - 10, 14)
  }
  body.lineStyle(4, shade(color, 0.5), 1)
  body.strokeRoundedRect(-w / 2, -h / 2, w, h, radius)

  const hit = scene.add.rectangle(0, 0, w, h + 8, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
  container.add([glow, body, hit])

  let selected = false
  hit.on('pointerover', () => { if (!selected) scene.tweens.add({ targets: container, scale: 1.03, duration: 140 }) })
  hit.on('pointerout', () => { if (!selected) scene.tweens.add({ targets: container, scale: 1, duration: 140 }) })
  hit.on('pointerdown', () => {
    scene.tweens.add({ targets: container, scaleX: 0.94, scaleY: 0.94, duration: 80, yoyo: true, onComplete: onPress })
  })

  let wobble: Phaser.Tweens.Tween | undefined
  const setSelected = (value: boolean) => {
    selected = value
    glow.setAlpha(value ? 1 : 0)
    wobble?.stop()
    wobble = undefined
    container.setAngle(0)
    scene.tweens.add({ targets: container, scale: value ? 1.05 : 1, duration: 220, ease: 'Back.easeOut' })
    if (value) {
      wobble = scene.tweens.add({ targets: container, angle: { from: -0.8, to: 0.8 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    }
  }

  return { container, hit, setSelected }
}

/** A round "sticker" badge with an emoji or short label, added into a container. */
export function addBadge(scene: Phaser.Scene, container: Phaser.GameObjects.Container, x: number, y: number, r: number, color: number, label: string, size = 30) {
  const g = scene.add.graphics()
  g.fillStyle(0x2B2350, 0.18)
  g.fillCircle(x, y + 5, r + 5)
  g.fillStyle(0xFFFFFF, 1)
  g.fillCircle(x, y, r + 5)
  g.fillStyle(color, 1)
  g.fillCircle(x, y, r)
  g.fillStyle(0xFFFFFF, 0.3)
  g.fillCircle(x - r * 0.35, y - r * 0.4, r * 0.28)
  const text = scene.add.text(x, y + 1, label, textStyle(size, '#FFFFFF')).setOrigin(0.5)
  container.add([g, text])
  return text
}

/** Pill-shaped chunky button. */
export function createPillButton(scene: Phaser.Scene, x: number, y: number, label: string, color: number, onPress: () => void, options: { width?: number; height?: number; size?: number; textColor?: string } = {}) {
  const w = options.width ?? Math.max(130, label.length * 11 + 56)
  const h = options.height ?? 52
  const container = scene.add.container(x, y)
  const g = scene.add.graphics()
  g.fillStyle(0x2B2350, 0.15)
  g.fillRoundedRect(-w / 2 + 3, -h / 2 + 8, w, h, h / 2)
  g.fillStyle(shade(color, -0.25), 1)
  g.fillRoundedRect(-w / 2, -h / 2 + 5, w, h, h / 2)
  g.fillStyle(color, 1)
  g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2)
  g.fillStyle(0xFFFFFF, 0.28)
  g.fillRoundedRect(-w / 2 + 14, -h / 2 + 6, w - 28, h * 0.3, h * 0.15)
  const text = scene.add.text(0, 1, label, textStyle(options.size ?? 20, options.textColor ?? '#FFFFFF')).setOrigin(0.5)
  const hit = scene.add.rectangle(0, 0, w, h + 6, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
  container.add([g, text, hit])
  hit.on('pointerover', () => scene.tweens.add({ targets: container, scale: 1.06, duration: 120 }))
  hit.on('pointerout', () => scene.tweens.add({ targets: container, scale: 1, duration: 120 }))
  hit.on('pointerdown', () => {
    scene.tweens.add({ targets: container, scaleX: 0.9, scaleY: 0.9, duration: 70, yoyo: true, onComplete: onPress })
  })
  return { container, text, hit }
}

/** Back button used on every hub screen. */
export function createBackPill(scene: Phaser.Scene, label: string, onPress: () => void) {
  return createPillButton(scene, 112, 50, `← ${label}`, 0xFFFFFF, onPress, { width: 190, height: 50, size: 19, textColor: PALETTE.ink })
}

/** Pop-up hype word that springs in, floats up and fades. */
export function popHype(scene: Phaser.Scene, x: number, y: number, label: string, color = '#FFFFFF', size = 40) {
  const text = scene.add.text(x, y, label, {
    ...textStyle(size, color),
    stroke: '#2B2350',
    strokeThickness: 7,
  }).setOrigin(0.5).setScale(0.2).setDepth(50).setAngle(Phaser.Math.Between(-8, 8))
  scene.tweens.add({ targets: text, scale: 1, duration: 260, ease: 'Back.easeOut' })
  scene.tweens.add({ targets: text, y: y - 70, alpha: 0, delay: 650, duration: 520, onComplete: () => text.destroy() })
  return text
}

/** Burst of confetti from a point. */
export function confetti(scene: Phaser.Scene, x: number, y: number, count = 18) {
  const colors = [0xFF4F9A, 0xFF9F1C, 0x8B5CF6, 0x14B8A6, 0xFACC15, 0x38BDF8]
  for (let i = 0; i < count; i++) {
    const piece = scene.add.rectangle(x, y, Phaser.Math.Between(8, 14), Phaser.Math.Between(10, 18), Phaser.Utils.Array.GetRandom(colors))
      .setDepth(60).setAngle(Phaser.Math.Between(0, 360))
    const angle = Phaser.Math.FloatBetween(0, Math.PI * 2)
    const distance = Phaser.Math.Between(70, 190)
    scene.tweens.add({
      targets: piece,
      x: x + Math.cos(angle) * distance,
      y: y + Math.sin(angle) * distance + 60,
      angle: piece.angle + Phaser.Math.Between(180, 540),
      alpha: 0,
      duration: Phaser.Math.Between(600, 1000),
      ease: 'Cubic.easeOut',
      onComplete: () => piece.destroy(),
    })
  }
}

/** Every tap anywhere on the screen leaves a little burst of sparkles. */
export function enableTapSparkles(scene: Phaser.Scene) {
  const colors = ['#FFE066', '#FF8AC2', '#8BE9FD', '#B9F18C', '#FFFFFF']
  const handler = (pointer: Phaser.Input.Pointer) => {
    for (let i = 0; i < 7; i++) {
      const spark = scene.add.text(pointer.worldX, pointer.worldY, Phaser.Utils.Array.GetRandom(['✦', '★', '✧', '•']), {
        fontSize: `${Phaser.Math.Between(14, 26)}px`,
        color: Phaser.Utils.Array.GetRandom(colors),
        fontFamily: FONT,
        stroke: '#2B2350',
        strokeThickness: 2,
      }).setOrigin(0.5).setDepth(200)
      const angle = (Math.PI * 2 * i) / 7 + Phaser.Math.FloatBetween(-0.3, 0.3)
      const distance = Phaser.Math.Between(30, 70)
      scene.tweens.add({
        targets: spark,
        x: spark.x + Math.cos(angle) * distance,
        y: spark.y + Math.sin(angle) * distance,
        angle: Phaser.Math.Between(-180, 180),
        alpha: 0,
        scale: 0.3,
        duration: Phaser.Math.Between(420, 650),
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      })
    }
  }
  scene.input.on('pointerdown', handler)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.input.off('pointerdown', handler))
}

/** Big round "app icon" button with an emoji and a label underneath. */
export function createDockButton(scene: Phaser.Scene, x: number, y: number, emoji: string, label: string, color: number, onPress: () => void) {
  const container = scene.add.container(x, y)
  const g = scene.add.graphics()
  g.fillStyle(0x2B2350, 0.2)
  g.fillCircle(2, 8, 44)
  g.fillStyle(shade(color, -0.25), 1)
  g.fillCircle(0, 5, 44)
  g.fillStyle(color, 1)
  g.fillCircle(0, 0, 44)
  g.fillStyle(0xFFFFFF, 0.3)
  g.fillEllipse(-10, -22, 46, 18)
  g.lineStyle(4, 0xFFFFFF, 1)
  g.strokeCircle(0, 0, 44)
  const icon = scene.add.text(0, 2, emoji, { fontSize: '40px', fontFamily: 'sans-serif' }).setOrigin(0.5)
  const caption = scene.add.text(0, 60, label, {
    ...textStyle(18, '#FFFFFF'),
    stroke: '#2B2350',
    strokeThickness: 5,
  }).setOrigin(0.5)
  const hit = scene.add.circle(0, 10, 52, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
  container.add([g, icon, caption, hit])
  hit.on('pointerover', () => scene.tweens.add({ targets: container, scale: 1.12, duration: 140, ease: 'Back.easeOut' }))
  hit.on('pointerout', () => scene.tweens.add({ targets: container, scale: 1, duration: 140 }))
  hit.on('pointerdown', () => {
    scene.tweens.add({ targets: container, scaleX: 0.85, scaleY: 0.85, duration: 80, yoyo: true, onComplete: onPress })
  })
  scene.tweens.add({ targets: icon, angle: { from: -8, to: 8 }, duration: 1200 + x % 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
  return container
}
