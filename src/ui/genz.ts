import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { useGameStore } from '../store/gameStore'
import { AVATARS, getAvatar, getStreak, levelFromStars, registerVisit, setAvatar } from './profile'
import { confetti, FONT } from './theme'
import { COVER, onStage, stage } from './stage'

// Gen Z design kit: dark aurora backgrounds, neon glass cards, an app-style top bar
// (avatar · level · streak · stars) and a floating bottom tab bar.

export const NEON = {
  pink: 0xFF4FD8,
  hotPink: 0xFF3D8B,
  violet: 0x8B5CF6,
  cyan: 0x22D3EE,
  lime: 0xA3E635,
  yellow: 0xFDE047,
  orange: 0xFB923C,
  night: 0x12082B,
  plum: 0x2B0F57,
}

export function hexString(color: number) {
  return `#${color.toString(16).padStart(6, '0')}`
}

export function neonText(size: number, color = '#FFFFFF', glow = NEON.pink): Phaser.Types.GameObjects.Text.TextStyle {
  return {
    fontFamily: FONT,
    fontSize: `${size}px`,
    fontStyle: '800',
    color,
    shadow: { offsetX: 0, offsetY: 0, color: hexString(glow), blur: 14, fill: true },
  }
}

export function plainText(size: number, color = '#FFFFFF', bold = true): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT, fontSize: `${size}px`, fontStyle: bold ? '800' : '500', color }
}

// ---------- Baked textures ----------

// Soft glows are many see-through layers, which is slow to redraw on every frame.
// They are painted once in white, shared by every screen, and tinted where they are used.

/** Paints a texture the first time it is asked for and returns its key. */
function bakeTexture(scene: Phaser.Scene, key: string, width: number, height: number, paint: (context: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return key
  const texture = scene.textures.createCanvas(key, Math.ceil(width), Math.ceil(height))
  if (!texture) return key
  paint(texture.getContext())
  texture.refresh()
  return key
}

function softGlowTexture(scene: Phaser.Scene) {
  const radius = 300
  return bakeTexture(scene, 'soft-glow', radius * 2, radius * 2, (context) => {
    const gradient = context.createRadialGradient(radius, radius, 0, radius, radius, radius)
    gradient.addColorStop(0, 'rgba(255, 255, 255, 0.36)')
    gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, radius * 2, radius * 2)
  })
}

/** A soft outline around a card: stacked strokes, each one wider and `spread` pixels further out. */
function cardGlowTexture(scene: Phaser.Scene, w: number, h: number, radius: number, layers = 4, spread = 2, strokeWidth = 5) {
  const margin = 20
  return bakeTexture(scene, `card-glow-${w}x${h}-${radius}-${layers}`, w + margin * 2, h + margin * 2, (context) => {
    context.strokeStyle = 'rgba(255, 255, 255, 0.16)'
    for (let i = 1; i <= layers; i++) {
      const left = margin - i * spread
      const right = margin + w + i * spread
      const bottom = margin + h + i * spread
      context.lineWidth = i * strokeWidth
      context.beginPath()
      context.moveTo(margin + w / 2, left)
      context.arcTo(right, left, right, margin + h / 2, radius + i * spread)
      context.arcTo(right, bottom, margin + w / 2, bottom, radius + i * spread)
      context.arcTo(left, bottom, left, margin + h / 2, radius + i * spread)
      context.arcTo(left, left, margin + w / 2, left, radius + i * spread)
      context.closePath()
      context.stroke()
    }
  })
}

// ---------- Background ----------

/** Deep purple night with drifting neon aurora blobs, twinkles and a glowing grid floor. */
export function drawAurora(scene: Phaser.Scene, accents: number[] = [NEON.pink, NEON.violet, NEON.cyan]) {
  const { left, top, right, bottom, fullWidth, fullHeight } = stage(scene)
  const base = scene.add.graphics().setDepth(-50)
  onStage(scene, (area) => {
    base.clear()
    base.fillGradientStyle(NEON.night, NEON.night, NEON.plum, 0x3A0B4F, 1)
    base.fillRect(area.left, area.top, area.fullWidth, area.fullHeight)
  })

  const glowTexture = softGlowTexture(scene)
  const spots = [
    { x: left + fullWidth * 0.15, y: top + fullHeight * 0.25 },
    { x: left + fullWidth * 0.85, y: top + fullHeight * 0.3 },
    { x: left + fullWidth * 0.5, y: top + fullHeight * 0.85 },
    { x: left + fullWidth * 0.7, y: top + fullHeight * 0.05 },
  ]
  spots.forEach((spot, i) => {
    const color = accents[i % accents.length]
    const blob = scene.add.image(spot.x, spot.y, glowTexture).setTint(color).setDepth(-48).setBlendMode(Phaser.BlendModes.ADD)
    scene.tweens.add({
      targets: blob,
      x: spot.x + Phaser.Math.Between(-140, 140),
      y: spot.y + Phaser.Math.Between(-80, 80),
      scale: { from: 0.9, to: 1.15 },
      duration: Phaser.Math.Between(6000, 9000),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    })
  })

  // Retro grid floor.
  const grid = scene.add.graphics().setDepth(-47)
  const horizon = top + fullHeight * 0.7
  const middle = left + fullWidth / 2
  const lines = Math.ceil(fullWidth / 110)
  grid.lineStyle(1, NEON.pink, 0.16)
  for (let i = -lines; i <= lines; i++) grid.lineBetween(middle + i * 18, horizon, middle + i * 150, bottom)
  for (let k = 0; k < 7; k++) {
    const y = horizon + (bottom - horizon) * Math.pow(k / 6, 1.8)
    grid.lineBetween(left, y, right, y)
  }

  for (let i = 0; i < 46; i++) {
    const dot = scene.add.image(Phaser.Math.Between(left, right), Phaser.Math.Between(top, top + fullHeight * 0.75), 'particle').setScale(Phaser.Math.FloatBetween(0.25, 0.6)).setAlpha(0.7).setDepth(-46)
    scene.tweens.add({ targets: dot, alpha: { from: 0.1, to: 0.9 }, duration: Phaser.Math.Between(900, 2400), delay: Phaser.Math.Between(0, 2000), yoyo: true, repeat: -1 })
  }
  // Floating sticker emojis.
  ;['✨', '💫', '🌟', '⭐', '🪐'].forEach((emoji, i) => {
    const t = scene.add.text(Phaser.Math.Between(left + 40, right - 40), bottom + 30, emoji, { fontSize: `${Phaser.Math.Between(22, 34)}px`, fontFamily: 'sans-serif' })
      .setOrigin(0.5).setAlpha(0.55).setDepth(-45)
    scene.tweens.add({ targets: t, y: top - 40, x: t.x + Phaser.Math.Between(-80, 80), angle: 40, duration: Phaser.Math.Between(14000, 20000), delay: i * 2600, repeat: -1 })
  })
}

// ---------- Glass card ----------

export interface GlassCard {
  container: Phaser.GameObjects.Container
  hit: Phaser.GameObjects.Rectangle
  setSelected: (value: boolean) => void
}

export function createGlassCard(scene: Phaser.Scene, x: number, y: number, w: number, h: number, accent: number, onPress: () => void, radius = 24): GlassCard {
  const container = scene.add.container(x, y)

  const glow = scene.add.image(0, 0, cardGlowTexture(scene, w, h, radius))
    .setTint(accent).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD)

  const body = scene.add.graphics()
  body.fillStyle(0x000000, 0.25)
  body.fillRoundedRect(-w / 2 + 4, -h / 2 + 10, w, h, radius)
  body.fillStyle(0x24124A, 0.82)
  body.fillRoundedRect(-w / 2, -h / 2, w, h, radius)
  body.fillStyle(accent, 0.16)
  body.fillRoundedRect(-w / 2, -h / 2, w, h, radius)
  body.fillStyle(0xFFFFFF, 0.07)
  body.fillRoundedRect(-w / 2 + 6, -h / 2 + 6, w - 12, h * 0.38, { tl: radius - 4, tr: radius - 4, bl: 12, br: 12 })
  const blob = Math.min(w, h) * 0.22
  body.fillStyle(accent, 0.22)
  body.fillCircle(w / 2 - blob - 10, -h / 2 + blob + 10, blob)
  body.lineStyle(2, accent, 0.95)
  body.strokeRoundedRect(-w / 2, -h / 2, w, h, radius)
  body.lineStyle(1, 0xFFFFFF, 0.25)
  body.strokeRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, radius - 4)

  // Holographic shimmer that sweeps across now and then.
  const maskShape = scene.make.graphics({}, false)
  maskShape.fillStyle(0xFFFFFF)
  maskShape.fillRoundedRect(x - w / 2, y - h / 2, w, h, radius)
  const shimmer = scene.add.rectangle(-w, 0, 46, h * 2.2, 0xFFFFFF, 0.13).setAngle(22).setVisible(false)
  shimmer.setMask(maskShape.createGeometryMask())
  // The mask costs a little on every frame, so the shimmer is only switched on while it crosses the card.
  const reach = Math.min(w * 0.98, w / 2 + h * 0.2 + 26)
  scene.tweens.add({ targets: shimmer, x: w, onUpdate: () => shimmer.setVisible(Math.abs(shimmer.x) < reach), duration: 1100, delay: Phaser.Math.Between(400, 3500), repeat: -1, repeatDelay: Phaser.Math.Between(3000, 6000), ease: 'Sine.easeInOut' })

  const hit = scene.add.rectangle(0, 0, w, h, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
  container.add([glow, body, shimmer, hit])
  container.once(Phaser.GameObjects.Events.DESTROY, () => {
    scene.tweens.killTweensOf([shimmer, glow, container])
    maskShape.destroy()
  })

  let selected = false
  let pulse: Phaser.Tweens.Tween | undefined
  hit.on('pointerover', () => {
    if (!selected) {
      scene.tweens.add({ targets: container, scale: 1.04, duration: 140 })
      glow.setAlpha(0.5)
    }
  })
  hit.on('pointerout', () => {
    if (!selected) {
      scene.tweens.add({ targets: container, scale: 1, duration: 140 })
      glow.setAlpha(0)
    }
  })
  hit.on('pointerdown', () => {
    audioManager.playEffect('tap')
    scene.tweens.add({ targets: container, scaleX: 0.93, scaleY: 0.93, duration: 80, yoyo: true, onComplete: onPress })
  })

  const setSelected = (value: boolean) => {
    selected = value
    pulse?.stop()
    pulse = undefined
    glow.setAlpha(value ? 1 : 0)
    scene.tweens.add({ targets: container, scale: value ? 1.05 : 1, duration: 220, ease: 'Back.easeOut' })
    if (value) pulse = scene.tweens.add({ targets: glow, alpha: { from: 0.65, to: 1 }, duration: 700, yoyo: true, repeat: -1 })
  }
  return { container, hit, setSelected }
}

/** Small neon pill tag, e.g. "🔥 Trending". */
export function addTag(scene: Phaser.Scene, container: Phaser.GameObjects.Container, x: number, y: number, label: string, color: number, textColor = '#FFFFFF') {
  const text = scene.add.text(x, y, label, plainText(13, textColor)).setOrigin(0.5)
  const w = text.width + 20
  const g = scene.add.graphics()
  g.fillStyle(color, 1)
  g.fillRoundedRect(x - w / 2, y - 12, w, 24, 12)
  container.add([g, text])
  return w
}

/** Glossy neon emoji orb. */
export function addOrb(scene: Phaser.Scene, container: Phaser.GameObjects.Container, x: number, y: number, r: number, color: number, emoji: string) {
  const g = scene.add.graphics()
  g.fillStyle(color, 0.25)
  g.fillCircle(x, y, r + 10)
  g.fillStyle(color, 1)
  g.fillCircle(x, y, r)
  g.fillStyle(0xFFFFFF, 0.35)
  g.fillEllipse(x - r * 0.25, y - r * 0.45, r * 0.9, r * 0.45)
  const t = scene.add.text(x, y + 2, emoji, { fontSize: `${Math.round(r * 1.05)}px`, fontFamily: 'sans-serif' }).setOrigin(0.5)
  container.add([g, t])
  return t
}

/** Neon gradient-ish pill button. */
export function createNeonButton(scene: Phaser.Scene, x: number, y: number, label: string, color: number, onPress: () => void, w = 200, h = 52) {
  const container = scene.add.container(x, y)
  const g = scene.add.graphics()
  g.fillStyle(color, 0.3)
  g.fillRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, (h + 12) / 2)
  g.fillStyle(color, 1)
  g.fillRoundedRect(-w / 2, -h / 2, w, h, h / 2)
  g.fillStyle(0xFFFFFF, 0.3)
  g.fillRoundedRect(-w / 2 + 14, -h / 2 + 5, w - 28, h * 0.32, h * 0.16)
  const text = scene.add.text(0, 1, label, plainText(21)).setOrigin(0.5)
  const hit = scene.add.rectangle(0, 0, w + 12, h + 12, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
  container.add([g, text, hit])
  hit.on('pointerover', () => scene.tweens.add({ targets: container, scale: 1.06, duration: 120 }))
  hit.on('pointerout', () => scene.tweens.add({ targets: container, scale: 1, duration: 120 }))
  hit.on('pointerdown', () => {
    audioManager.playEffect('tap')
    scene.tweens.add({ targets: container, scaleX: 0.9, scaleY: 0.9, duration: 70, yoyo: true, onComplete: onPress })
  })
  return { container, text }
}

// ---------- Top bar ----------

function glassPanel(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r: number, border = 0xFFFFFF) {
  g.fillStyle(0x000000, 0.25)
  g.fillRoundedRect(x + 2, y + 6, w, h, r)
  g.fillStyle(0x1A0B3A, 0.72)
  g.fillRoundedRect(x, y, w, h, r)
  g.fillStyle(0xFFFFFF, 0.06)
  g.fillRoundedRect(x + 4, y + 4, w - 8, h * 0.42, { tl: r - 4, tr: r - 4, bl: 8, br: 8 })
  g.lineStyle(2, border, 0.35)
  g.strokeRoundedRect(x, y, w, h, r)
}

/** App-style top bar: avatar + level/XP on the left, streak, stars and sound on the right. */
export function createHud(scene: Phaser.Scene) {
  const { width, top } = stage(scene)
  const layer = scene.add.container(0, top).setDepth(60)

  // Profile chip.
  const pg = scene.add.graphics()
  glassPanel(pg, 18, 14, 300, 62, 31, NEON.pink)
  const avatarRing = scene.add.graphics()
  avatarRing.fillStyle(NEON.pink, 1)
  avatarRing.fillCircle(50, 45, 25)
  avatarRing.fillStyle(NEON.violet, 1)
  avatarRing.fillCircle(50, 45, 21)
  const avatar = scene.add.text(50, 47, getAvatar(), { fontSize: '30px', fontFamily: 'sans-serif' }).setOrigin(0.5)
  const edit = scene.add.text(68, 64, '✏️', { fontSize: '14px', fontFamily: 'sans-serif' }).setOrigin(0.5)
  const levelText = scene.add.text(86, 32, '', neonText(19, '#FFFFFF', NEON.pink)).setOrigin(0, 0.5)
  const xpBack = scene.add.graphics()
  xpBack.fillStyle(0xFFFFFF, 0.14)
  xpBack.fillRoundedRect(86, 50, 210, 12, 6)
  const xpBar = scene.add.graphics()
  const xpHint = scene.add.text(296, 32, '', plainText(13, '#C9B8FF', false)).setOrigin(1, 0.5)
  const profileHit = scene.add.rectangle(168, 45, 300, 62, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
  profileHit.on('pointerdown', () => {
    audioManager.playEffect('tap')
    openAvatarPicker(scene, () => avatar.setText(getAvatar()))
  })
  layer.add([pg, avatarRing, avatar, edit, levelText, xpBack, xpBar, xpHint, profileHit])

  // Right side chips.
  const rg = scene.add.graphics()
  glassPanel(rg, width - 356, 14, 120, 62, 31, NEON.orange)
  glassPanel(rg, width - 226, 14, 140, 62, 31, NEON.yellow)
  glassPanel(rg, width - 76, 14, 62, 62, 31, NEON.cyan)
  const streakText = scene.add.text(width - 296, 45, '', neonText(22, '#FFFFFF', NEON.orange)).setOrigin(0.5)
  const starText = scene.add.text(width - 156, 45, '', neonText(22, '#FFFFFF', NEON.yellow)).setOrigin(0.5)
  const soundText = scene.add.text(width - 45, 46, '', { fontSize: '28px', fontFamily: 'sans-serif' }).setOrigin(0.5)
  const soundHit = scene.add.circle(width - 45, 45, 31, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
  soundHit.on('pointerdown', () => {
    const state = useGameStore.getState()
    state.toggleMute()
    if (!useGameStore.getState().isMuted) {
      void audioManager.unlock().then(() => {
        audioManager.playEffect('success')
        void audioManager.startBackgroundMusic()
      })
    }
  })
  layer.add([rg, streakText, starText, soundText, soundHit])

  let lastStars = -1
  const refresh = () => {
    const state = useGameStore.getState()
    const { level, progress, toNext } = levelFromStars(state.stars)
    levelText.setText(`Level ${level}`)
    xpHint.setText(`${toNext}⭐ to Lv ${level + 1}`)
    xpBar.clear()
    const w = Math.max(12, 210 * progress)
    xpBar.fillStyle(NEON.cyan, 1)
    xpBar.fillRoundedRect(86, 50, w, 12, 6)
    xpBar.fillStyle(NEON.pink, 1)
    xpBar.fillRoundedRect(86, 50, w * 0.55, 12, { tl: 6, bl: 6, tr: 0, br: 0 })
    xpBar.fillStyle(0xFFFFFF, 0.4)
    xpBar.fillRoundedRect(90, 52, Math.max(4, w - 8), 3, 2)
    streakText.setText(`🔥 ${Math.max(1, getStreak())}`)
    starText.setText(`⭐ ${state.stars}`)
    soundText.setText(state.isMuted ? '🔇' : '🔊')
    if (lastStars >= 0 && state.stars > lastStars) scene.tweens.add({ targets: starText, scale: { from: 1.5, to: 1 }, duration: 400, ease: 'Back.easeOut' })
    lastStars = state.stars
  }
  refresh()
  const unsubscribe = useGameStore.subscribe(refresh)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe)
  return { layer, refresh }
}

// ---------- Bottom tab bar ----------

export type TabKey = 'home' | 'tiny' | 'play' | 'learn' | 'friends'
const TABS: Array<{ key: TabKey; emoji: string; label: string; scene: string; color: number }> = [
  { key: 'home', emoji: '🏝️', label: 'Home', scene: 'AdventureMapScene', color: NEON.cyan },
  { key: 'tiny', emoji: '🧸', label: 'Tiny', scene: 'TinyHubScene', color: NEON.yellow },
  { key: 'play', emoji: '🎮', label: 'Play', scene: 'RelaxationHubScene', color: NEON.pink },
  { key: 'learn', emoji: '📚', label: 'Learn', scene: 'LearningHubScene', color: NEON.orange },
  { key: 'friends', emoji: '🐾', label: 'Friends', scene: 'CompanionScene', color: NEON.lime },
]

/** Floating glass tab bar. `beforeLeave` lets a scene release its bindings before switching. */
export function createTabBar(scene: Phaser.Scene, active: TabKey, beforeLeave?: () => void) {
  const { width, bottom, portrait } = stage(scene)
  const tabW = 128
  const barW = tabW * TABS.length + 16
  // Upright phones are held by the bottom edge, so the bar is larger there.
  const size = portrait ? 1.06 : 1
  const layer = scene.add.container(width / 2, bottom - 50 * size).setDepth(60).setScale(size)
  const g = scene.add.graphics()
  glassPanel(g, -barW / 2, -34, barW, 68, 34, NEON.violet)
  layer.add(g)
  let leaving = false
  TABS.forEach((tab, i) => {
    const x = -barW / 2 + 8 + tabW * i + tabW / 2
    const isActive = tab.key === active
    if (isActive) {
      const pill = scene.add.graphics()
      pill.fillStyle(tab.color, 0.3)
      pill.fillRoundedRect(x - tabW / 2 + 2, -28, tabW - 4, 56, 28)
      pill.fillStyle(tab.color, 1)
      pill.fillRoundedRect(x - tabW / 2 + 8, -24, tabW - 16, 48, 24)
      pill.fillStyle(0xFFFFFF, 0.3)
      pill.fillRoundedRect(x - tabW / 2 + 18, -20, tabW - 36, 12, 6)
      layer.add(pill)
    }
    const emoji = scene.add.text(isActive ? x - 38 : x, isActive ? 1 : -6, tab.emoji, { fontSize: '26px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    const label = scene.add.text(isActive ? x - 20 : x, isActive ? 1 : 20, tab.label, plainText(isActive ? 18 : portrait ? 16 : 13, isActive ? '#1A0B3A' : '#C9B8FF')).setOrigin(isActive ? 0 : 0.5, 0.5)
    const hit = scene.add.rectangle(x, 0, tabW, 64, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
    layer.add([emoji, label, hit])
    if (isActive) scene.tweens.add({ targets: emoji, angle: { from: -10, to: 10 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    hit.on('pointerover', () => { if (!isActive) scene.tweens.add({ targets: emoji, y: -10, scale: 1.2, duration: 120 }) })
    hit.on('pointerout', () => { if (!isActive) scene.tweens.add({ targets: emoji, y: -6, scale: 1, duration: 120 }) })
    hit.on('pointerdown', () => {
      if (isActive || leaving) return
      leaving = true
      audioManager.playEffect('tap')
      beforeLeave?.()
      scene.cameras.main.fadeOut(180, 18, 8, 43)
      scene.time.delayedCall(190, () => scene.scene.start(tab.scene))
    })
  })
  return layer
}

/** Neon page title on the left with a subtitle beneath. */
export function addPageTitle(scene: Phaser.Scene, title: string, subtitle: string, glow = NEON.pink) {
  const { top, portrait } = stage(scene)
  const y = portrait ? top + 118 : 118
  scene.add.text(portrait ? 30 : 44, y, title, neonText(44, '#FFFFFF', glow)).setOrigin(0, 0.5)
  scene.add.text(portrait ? 32 : 46, y + 38, subtitle, plainText(18, '#C9B8FF', false)).setOrigin(0, 0.5)
}

// ---------- Modals ----------

function openModal(scene: Phaser.Scene, w: number, h: number, accent: number) {
  const { width, height } = stage(scene)
  const layer = scene.add.container(width / 2, height / 2).setDepth(90)
  const dim = scene.add.rectangle(0, 0, COVER, COVER, 0x0A0418, 0.7).setInteractive()
  const glow = scene.add.image(0, 0, cardGlowTexture(scene, w, h, 34, 3, 3, 6)).setTint(accent)
  const g = scene.add.graphics()
  g.fillStyle(0x1A0B3A, 0.96)
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 34)
  g.fillStyle(accent, 0.14)
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 34)
  g.lineStyle(3, accent, 1)
  g.strokeRoundedRect(-w / 2, -h / 2, w, h, 34)
  layer.add([dim, glow, g])
  layer.setScale(0.7).setAlpha(0)
  scene.tweens.add({ targets: layer, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' })
  const close = () => scene.tweens.add({ targets: layer, scale: 0.8, alpha: 0, duration: 160, onComplete: () => layer.destroy() })
  return { layer, close }
}

export function openAvatarPicker(scene: Phaser.Scene, onPicked: () => void) {
  const { layer, close } = openModal(scene, 620, 380, NEON.violet)
  layer.add(scene.add.text(0, -150, 'Pick your avatar ✨', neonText(32, '#FFFFFF', NEON.violet)).setOrigin(0.5))
  const current = getAvatar()
  AVATARS.forEach((emoji, i) => {
    const col = i % 6
    const row = Math.floor(i / 6)
    const x = -225 + col * 90
    const y = -60 + row * 100
    const g = scene.add.graphics()
    const isCurrent = emoji === current
    g.fillStyle(isCurrent ? NEON.pink : 0xFFFFFF, isCurrent ? 1 : 0.1)
    g.fillCircle(x, y, 38)
    const t = scene.add.text(x, y + 2, emoji, { fontSize: '42px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    const hit = scene.add.circle(x, y, 40, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
    hit.on('pointerover', () => scene.tweens.add({ targets: t, scale: 1.25, angle: 10, duration: 120 }))
    hit.on('pointerout', () => scene.tweens.add({ targets: t, scale: 1, angle: 0, duration: 120 }))
    hit.on('pointerdown', () => {
      setAvatar(i)
      audioManager.playEffect('success')
      confetti(scene, stage(scene).width / 2 + x, stage(scene).height / 2 + y, 14)
      onPicked()
      close()
    })
    layer.add([g, t, hit])
  })
  const closeBtn = createNeonButton(scene, 0, 140, 'Close', NEON.violet, close, 160, 46)
  layer.add(closeBtn.container)
}

/** Once per day: count the visit, show the streak and give a bonus star. */
export function maybeShowDailyStreak(scene: Phaser.Scene, onDone?: () => void): (() => void) | null {
  const { streak, newDay } = registerVisit()
  if (!newDay) return null
  const { layer, close } = openModal(scene, 520, 360, NEON.orange)
  const fire = scene.add.text(0, -100, '🔥', { fontSize: '96px', fontFamily: 'sans-serif' }).setOrigin(0.5)
  scene.tweens.add({ targets: fire, scale: { from: 0.9, to: 1.12 }, duration: 500, yoyo: true, repeat: -1 })
  const title = scene.add.text(0, 0, streak > 1 ? `${streak} day streak!` : 'Day 1 streak!', neonText(40, '#FFFFFF', NEON.orange)).setOrigin(0.5)
  const sub = scene.add.text(0, 48, 'Come back every day to keep it lit 🔥\n+1 ⭐ daily bonus', { ...plainText(19, '#FFD9B0', false), align: 'center' }).setOrigin(0.5)
  let claimed = false
  const claim = () => {
    if (claimed) return
    claimed = true
    useGameStore.getState().addStars(1)
    close()
    onDone?.()
  }
  const btn = createNeonButton(scene, 0, 128, "Let's gooo 🚀", NEON.hotPink, claim, 230, 54)
  layer.add([fire, title, sub, btn.container])
  scene.time.delayedCall(250, () => confetti(scene, stage(scene).width / 2, stage(scene).height / 2 - 120, 26))
  audioManager.playEffect('success')
  return claim
}
