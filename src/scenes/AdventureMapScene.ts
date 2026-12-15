import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { getNextPlayableNode, getWorld, WORLD_ORDER, type GameModule } from '../config/gameContent'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { useGameStore } from '../store/gameStore'
import { createTara, type Tara } from '../ui/mascot'
import { createHud, createTabBar, maybeShowDailyStreak } from '../ui/genz'
import { createPillButton, enableTapSparkles, FONT, shade, textStyle } from '../ui/theme'
import { onStage, stage } from '../ui/stage'

// The home screen is a living world: floating islands over a sparkling sea,
// a rainbow, drifting clouds, a jumping dolphin – and Tara the star, who hops
// to whichever island you pick.

interface IslandView {
  module: GameModule
  x: number
  y: number
  island: Phaser.GameObjects.Container
  glow: Phaser.GameObjects.Arc
  goButton: Phaser.GameObjects.Container
  progressStars: Phaser.GameObjects.Text[]
  nextTitle: string
  complete: boolean
}


export class AdventureMapScene extends Phaser.Scene {
  private islands: IslandView[] = []
  private spots: Array<{ x: number; y: number }> = []
  private seaY = 548
  private selectedIndex = 0
  private cleanupInput: (() => void) | null = null
  private unsubscribeStore: (() => void) | null = null
  private transitioning = false
  private dismissPopup: (() => void) | null = null
  private sea!: Phaser.GameObjects.Graphics
  private tara!: Tara

  constructor() {
    super({ key: 'AdventureMapScene' })
  }

  create() {
    this.islands = []
    this.selectedIndex = 0
    this.transitioning = false
    inputManager.setControlProfile(CONTROL_PROFILES.map)
    useGameStore.getState().setScreen('map')
    this.syncAudio()
    enableTapSparkles(this)

    this.arrange()
    this.createSky()
    this.createRainbow()
    this.createClouds()
    this.sea = this.add.graphics().setDepth(-5)
    this.createSeaLife()
    this.createTrails()
    WORLD_ORDER.forEach((module, index) => this.islands.push(this.createIsland(module, index)))
    createHud(this)
    createTabBar(this, 'home', () => this.releaseBindings())

    const first = this.spots[0]
    this.tara = createTara(this, first.x, first.y - 200, 0.72)

    this.cleanupInput = inputManager.onInput((action) => {
      if (this.dismissPopup) {
        if (action === GameAction.CONFIRM || action === GameAction.BACK) this.dismissPopup()
        return
      }
      switch (action) {
        case GameAction.LEFT:
        case GameAction.UP:
          this.select((this.selectedIndex - 1 + this.islands.length) % this.islands.length)
          break
        case GameAction.RIGHT:
        case GameAction.DOWN:
          this.select((this.selectedIndex + 1) % this.islands.length)
          break
        case GameAction.CONFIRM:
          this.confirmSelection()
          break
        case GameAction.OPTION_4:
          this.openScene('CompanionScene')
          break
        case GameAction.OPTION_3:
          this.openScene('LearningHubScene')
          break
        case GameAction.OPTION_2:
          this.openScene('RelaxationHubScene')
          break
      }
    })

    this.unsubscribeStore = useGameStore.subscribe(() => this.refreshState())
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.releaseBindings())

    this.refreshState()
    this.select(0, true)
    this.cameras.main.fadeIn(400, 255, 255, 255)
    this.dismissPopup = null
    this.time.delayedCall(700, () => {
      this.dismissPopup = maybeShowDailyStreak(this, () => { this.dismissPopup = null })
      if (!this.dismissPopup) this.tara.say('Hi there! Tap an island,\nthen tap "Let\'s go!"', 4200)
    })
    audioManager.speak('Hi there! Welcome to Lil Goat. Pick an island to start exploring.')
  }

  update(time: number) {
    this.drawSea(time)
  }

  /** Islands sit side by side on wide screens, and step down the screen on upright ones. */
  private arrange() {
    const { portrait, top, bottom } = stage(this)
    if (!portrait) {
      this.seaY = 548
      this.spots = [{ x: 250, y: 318 }, { x: 640, y: 286 }, { x: 1030, y: 318 }]
      return
    }
    this.seaY = bottom - 200
    const first = top + 330
    const step = (this.seaY - 205 - first) / 2
    this.spots = [{ x: 190, y: first }, { x: 530, y: first + step }, { x: 190, y: first + step * 2 }]
  }

  // ---------- Scenery ----------

  private createSky() {
    const { left, top, right } = stage(this)
    const sky = this.add.graphics().setDepth(-30)
    onStage(this, (area) => {
      sky.clear()
      sky.fillGradientStyle(0x7CC6FF, 0x7CC6FF, 0xFFD9EC, 0xFFE9C7, 1)
      sky.fillRect(area.left, area.top, area.fullWidth, area.fullHeight)
    })
    for (let i = 0; i < 18; i++) {
      const twinkle = this.add.text(Phaser.Math.Between(left + 20, right - 20), Phaser.Math.Between(top + 110, this.seaY - 80), Phaser.Utils.Array.GetRandom(['✦', '✧']), {
        fontSize: `${Phaser.Math.Between(12, 22)}px`, color: '#FFFFFF', fontFamily: FONT,
      }).setOrigin(0.5).setDepth(-28).setAlpha(0.2)
      this.tweens.add({ targets: twinkle, alpha: { from: 0.15, to: 0.95 }, duration: Phaser.Math.Between(800, 2000), delay: Phaser.Math.Between(0, 1500), yoyo: true, repeat: -1 })
    }
  }

  private createRainbow() {
    const { width, portrait } = stage(this)
    const colors = [0xFF6B6B, 0xFFA94D, 0xFFE066, 0x8CE99A, 0x74C0FC, 0xB197FC]
    const rainbow = this.add.graphics().setDepth(-26).setAlpha(0.5)
    colors.forEach((color, index) => {
      rainbow.lineStyle(18, color, 1)
      rainbow.beginPath()
      rainbow.arc(width / 2, this.seaY + 10, (portrait ? 340 : 430) - index * 18, Math.PI, Math.PI * 2)
      rainbow.strokePath()
    })
    this.tweens.add({ targets: rainbow, alpha: { from: 0.38, to: 0.6 }, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
  }

  private createClouds() {
    const { left, top, right } = stage(this)
    const makeCloud = (x: number, y: number, scale: number) => {
      const cloud = this.add.container(x, y).setDepth(-24).setScale(scale)
      const g = this.add.graphics()
      g.fillStyle(0xFFFFFF, 0.92)
      g.fillCircle(-40, 8, 26)
      g.fillCircle(-12, -8, 34)
      g.fillCircle(24, 0, 30)
      g.fillCircle(50, 12, 20)
      g.fillRoundedRect(-62, 6, 128, 30, 15)
      cloud.add(g)
      const speed = Phaser.Math.Between(16, 30)
      this.tweens.add({
        targets: cloud,
        x: right + 120,
        duration: ((right + 120 - x) / speed) * 1000,
        onComplete: () => {
          cloud.x = left - 120
          this.tweens.add({ targets: cloud, x: right + 120, duration: ((right - left + 240) / speed) * 1000, repeat: -1 })
        },
      })
    }
    const across = (share: number) => left + (right - left) * share
    makeCloud(across(0.12), top + 150, 0.9)
    makeCloud(across(0.4), top + 125, 0.7)
    makeCloud(across(0.69), top + 165, 1)
    makeCloud(across(0.92), top + 120, 0.6)
  }

  private drawSea(time: number) {
    const { left, right, bottom } = stage(this)
    const g = this.sea
    g.clear()
    g.fillGradientStyle(0x4CC9F0, 0x4CC9F0, 0x3A86FF, 0x3A86FF, 1)
    g.beginPath()
    g.moveTo(left, bottom)
    for (let x = left; x < right + 16; x += 16) g.lineTo(x, this.seaY + Math.sin(x / 70 + time / 600) * 7)
    g.lineTo(right, bottom)
    g.closePath()
    g.fillPath()
    // Foam line.
    g.lineStyle(5, 0xFFFFFF, 0.85)
    g.beginPath()
    for (let x = left; x < right + 16; x += 16) {
      const y = this.seaY + Math.sin(x / 70 + time / 600) * 7
      if (x === left) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.strokePath()
    // A second, lighter wave.
    g.lineStyle(4, 0xFFFFFF, 0.35)
    g.beginPath()
    for (let x = left; x < right + 16; x += 16) {
      const y = this.seaY + 42 + Math.sin(x / 55 - time / 500) * 5
      if (x === left) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.strokePath()
  }

  private createSeaLife() {
    const { left, right } = stage(this)
    // Sailing boats.
    const boat = this.add.text(left - 60, this.seaY + 22, '⛵', { fontSize: '44px', fontFamily: 'sans-serif' }).setOrigin(0.5).setDepth(-4)
    this.tweens.add({ targets: boat, x: right + 60, duration: 26000, repeat: -1 })
    this.tweens.add({ targets: boat, angle: { from: -6, to: 6 }, y: this.seaY + 16, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    const duck = this.add.text(right + 40, this.seaY + 70, '🦆', { fontSize: '34px', fontFamily: 'sans-serif' }).setOrigin(0.5).setDepth(-4).setFlipX(true)
    this.tweens.add({ targets: duck, x: left - 40, duration: 34000, repeat: -1 })

    // A dolphin leaps out of the water every few seconds.
    this.time.addEvent({
      delay: 5200,
      loop: true,
      callback: () => {
        const startX = Phaser.Math.Between(left + 40, right - 230)
        const dolphin = this.add.text(startX, this.seaY + 30, '🐬', { fontSize: '46px', fontFamily: 'sans-serif' }).setOrigin(0.5).setDepth(-3)
        const p = { t: 0 }
        this.tweens.add({
          targets: p,
          t: 1,
          duration: 1300,
          onUpdate: () => {
            dolphin.x = startX + p.t * 170
            dolphin.y = this.seaY + 30 - Math.sin(Math.PI * p.t) * 120
            dolphin.angle = Phaser.Math.Linear(-35, 40, p.t)
          },
          onComplete: () => {
            this.splash(dolphin.x, this.seaY + 6)
            dolphin.destroy()
          },
        })
        this.splash(startX, this.seaY + 6)
      },
    })
  }

  private splash(x: number, y: number) {
    for (let i = 0; i < 8; i++) {
      const drop = this.add.circle(x, y, Phaser.Math.Between(3, 6), 0xFFFFFF, 0.9).setDepth(-2)
      this.tweens.add({
        targets: drop,
        x: x + Phaser.Math.Between(-40, 40),
        y: y - Phaser.Math.Between(20, 50),
        alpha: 0,
        duration: 500,
        ease: 'Quad.easeOut',
        onComplete: () => drop.destroy(),
      })
    }
  }

  /** Dotted trails linking the islands. */
  private createTrails() {
    const g = this.add.graphics().setDepth(-8)
    for (let i = 0; i < this.spots.length - 1; i++) {
      const a = this.spots[i]
      const b = this.spots[i + 1]
      const side = Math.sign(b.x - a.x)
      const { portrait } = stage(this)
      const curve = new Phaser.Curves.QuadraticBezier(
        new Phaser.Math.Vector2(a.x + side * (portrait ? 140 : 110), a.y + (portrait ? 0 : 30)),
        portrait
          ? new Phaser.Math.Vector2(b.x, a.y)
          : new Phaser.Math.Vector2((a.x + b.x) / 2, Math.max(a.y, b.y) + 110),
        portrait ? new Phaser.Math.Vector2(b.x, b.y - 215) : new Phaser.Math.Vector2(b.x - 110, b.y + 30),
      )
      curve.getSpacedPoints(14).forEach((point, index) => {
        g.fillStyle(0xFFFFFF, index % 2 === 0 ? 0.95 : 0.6)
        g.fillCircle(point.x, point.y, index % 2 === 0 ? 6 : 4)
      })
    }
  }

  // ---------- Islands ----------

  private createIsland(module: GameModule, index: number): IslandView {
    const world = getWorld(module)
    const { x, y } = this.spots[index]

    const glow = this.add.circle(x, y - 30, 175, world.primaryColor, 0.22).setDepth(-7).setAlpha(0)
    this.tweens.add({ targets: glow, scale: { from: 0.92, to: 1.06 }, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })

    const island = this.add.container(x, y).setDepth(-6)
    island.add(this.drawIslandBase(world.primaryColor))
    if (module === 'math') this.decorateMangoGarden(island)
    if (module === 'comparison') this.decorateBanyanForest(island)
    if (module === 'pinyin') this.decorateMonsoonHarbor(island)

    const hit = this.add.ellipse(0, -50, 280, 260, 0xFFFFFF, 0.001).setInteractive({ useHandCursor: true })
    island.add(hit)
    hit.on('pointerdown', () => {
      if (this.selectedIndex === index) this.confirmSelection()
      else this.select(index)
    })
    this.tweens.add({ targets: island, y: y - 8, duration: 1800 + index * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })

    // Name ribbon.
    const ribbon = this.add.container(x, y + 108).setDepth(5)
    const rw = 250
    const rg = this.add.graphics()
    rg.fillStyle(shade(world.primaryColor, -0.3), 1)
    rg.fillTriangle(-rw / 2 - 22, 4, -rw / 2 + 6, -14, -rw / 2 + 6, 26)
    rg.fillTriangle(rw / 2 + 22, 4, rw / 2 - 6, -14, rw / 2 - 6, 26)
    rg.fillStyle(world.primaryColor, 1)
    rg.fillRoundedRect(-rw / 2, -22, rw, 46, 14)
    rg.fillStyle(0xFFFFFF, 0.25)
    rg.fillRoundedRect(-rw / 2 + 10, -18, rw - 20, 12, 6)
    rg.lineStyle(3, 0xFFFFFF, 1)
    rg.strokeRoundedRect(-rw / 2, -22, rw, 46, 14)
    ribbon.add([rg, this.add.text(0, 1, world.name, textStyle(25, '#FFFFFF')).setOrigin(0.5)])

    // Five progress stars, one per stop.
    const progressStars = world.nodes.map((_, nodeIndex) => this.add.text(x - 64 + nodeIndex * 32, y + 150, '☆', {
      ...textStyle(28, '#FFFFFF'),
      stroke: '#2B2350',
      strokeThickness: 5,
    }).setOrigin(0.5).setDepth(5))

    const goButton = createPillButton(this, x, y + 200, "Let's go! ▶", world.primaryColor, () => {
      this.select(index, true)
      this.confirmSelection()
    }, { width: 190, height: 52, size: 22 }).container.setDepth(6).setVisible(false)

    return { module, x, y, island, glow, goButton, progressStars, nextTitle: '', complete: false }
  }

  private drawIslandBase(grass: number) {
    const g = this.add.graphics()
    // Rocky underside.
    g.fillStyle(0x7A4E2D, 1)
    g.fillPoints([
      new Phaser.Math.Vector2(-125, 0), new Phaser.Math.Vector2(125, 0), new Phaser.Math.Vector2(95, 45),
      new Phaser.Math.Vector2(40, 92), new Phaser.Math.Vector2(0, 74), new Phaser.Math.Vector2(-45, 98),
      new Phaser.Math.Vector2(-95, 48),
    ], true)
    g.fillStyle(0x9C6B3F, 1)
    g.fillPoints([
      new Phaser.Math.Vector2(-110, 4), new Phaser.Math.Vector2(110, 4), new Phaser.Math.Vector2(80, 38),
      new Phaser.Math.Vector2(30, 70), new Phaser.Math.Vector2(-30, 64), new Phaser.Math.Vector2(-80, 40),
    ], true)
    g.fillStyle(0xC08A57, 1)
    g.fillCircle(-40, 30, 8)
    g.fillCircle(25, 42, 6)
    g.fillCircle(60, 22, 5)
    // Grass top with a darker lip.
    g.fillStyle(shade(grass, -0.25), 1)
    g.fillEllipse(0, 4, 262, 58)
    g.fillStyle(0x58D68D, 1)
    g.fillEllipse(0, -4, 256, 54)
    g.fillStyle(0x7EE2A8, 1)
    g.fillEllipse(-30, -10, 170, 26)
    // Little hanging vines.
    g.lineStyle(4, 0x2F9E62, 1)
    g.lineBetween(-80, 16, -84, 40)
    g.lineBetween(70, 18, 74, 46)
    g.lineBetween(10, 26, 8, 52)
    return g
  }

  private decorateMangoGarden(island: Phaser.GameObjects.Container) {
    const g = this.add.graphics()
    g.fillStyle(0x8B5A2B, 1)
    g.fillRoundedRect(-36, -92, 20, 90, 8)
    g.fillStyle(0x15803D, 1)
    g.fillCircle(-26, -122, 52)
    g.fillCircle(-66, -96, 36)
    g.fillCircle(14, -98, 38)
    g.fillStyle(0x22A35A, 1)
    g.fillCircle(-40, -134, 30)
    g.fillCircle(2, -118, 24)
    // Mangoes.
    const mangoes = [[-50, -100], [-10, -130], [10, -96], [-62, -128], [-26, -88]]
    mangoes.forEach(([mx, my]) => {
      g.fillStyle(0xFFB020, 1)
      g.fillEllipse(mx, my, 16, 20)
      g.fillStyle(0xFF7A00, 0.6)
      g.fillEllipse(mx + 3, my + 3, 9, 12)
    })
    // Marigold flowers.
    ;[[60, -14], [84, -6], [40, -2], [100, -16]].forEach(([fx, fy]) => {
      g.fillStyle(0xFF9F1C, 1)
      g.fillCircle(fx, fy, 9)
      g.fillStyle(0xFFD23F, 1)
      g.fillCircle(fx, fy, 4)
    })
    island.add(g)
    const peacock = this.add.text(70, -48, '🦚', { fontSize: '46px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    island.add(peacock)
    this.tweens.add({ targets: peacock, angle: { from: -6, to: 6 }, duration: 800, yoyo: true, repeat: -1 })
    // Floating numbers.
    ;['1', '2', '3'].forEach((n, i) => {
      const bubble = this.add.text(-100 + i * 30, -170 - i * 10, n, {
        ...textStyle(24, '#FFFFFF'), stroke: '#22A35A', strokeThickness: 6,
      }).setOrigin(0.5)
      island.add(bubble)
      this.tweens.add({ targets: bubble, y: bubble.y - 12, duration: 1000 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    })
  }

  private decorateBanyanForest(island: Phaser.GameObjects.Container) {
    const g = this.add.graphics()
    g.fillStyle(0x7A4E2D, 1)
    g.fillRoundedRect(-22, -96, 44, 96, 12)
    g.fillStyle(0x15803D, 1)
    g.fillEllipse(0, -128, 250, 96)
    g.fillStyle(0x1E9B4F, 1)
    g.fillEllipse(-50, -146, 120, 60)
    g.fillEllipse(56, -140, 120, 56)
    g.fillStyle(0x34C26E, 1)
    g.fillEllipse(-10, -160, 90, 36)
    // Hanging aerial roots.
    g.lineStyle(4, 0x8B5A2B, 1)
    ;[-100, -74, -50, 48, 72, 98].forEach((rx, i) => g.lineBetween(rx, -96, rx + (i % 2 ? 3 : -3), -30 - (i % 3) * 14))
    island.add(g)
    const monkey = this.add.text(78, -86, '🐒', { fontSize: '40px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    island.add(monkey)
    this.tweens.add({ targets: monkey, y: -76, angle: { from: -12, to: 12 }, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    const owl = this.add.text(-72, -40, '🦉', { fontSize: '32px', fontFamily: 'sans-serif' }).setOrigin(0.5)
    island.add(owl)
    // Big and small comparison signs.
    const signs = this.add.text(0, -194, '<  >', { ...textStyle(30, '#FFFFFF'), stroke: '#3B82F6', strokeThickness: 7 }).setOrigin(0.5)
    island.add(signs)
    this.tweens.add({ targets: signs, scale: { from: 0.9, to: 1.12 }, duration: 900, yoyo: true, repeat: -1 })
  }

  private decorateMonsoonHarbor(island: Phaser.GameObjects.Container) {
    const g = this.add.graphics()
    // Little hut.
    g.fillStyle(0xFDE68A, 1)
    g.fillRoundedRect(-80, -70, 80, 66, 8)
    g.fillStyle(0xE11D48, 1)
    g.fillTriangle(-92, -68, 12, -68, -40, -116)
    g.fillStyle(0x7A4E2D, 1)
    g.fillRoundedRect(-50, -44, 22, 40, 6)
    g.fillStyle(0x38BDF8, 1)
    g.fillRect(-72, -56, 14, 14)
    // Palm tree.
    g.fillStyle(0x8B5A2B, 1)
    g.fillRoundedRect(56, -100, 12, 100, 6)
    g.fillStyle(0x16A34A, 1)
    g.fillEllipse(40, -106, 70, 20)
    g.fillEllipse(86, -106, 70, 20)
    g.fillEllipse(62, -118, 26, 50)
    island.add(g)

    // Rain cloud with falling drops.
    const cloud = this.add.graphics()
    cloud.fillStyle(0xE2E8F0, 1)
    cloud.fillCircle(-30, -176, 26)
    cloud.fillCircle(0, -188, 32)
    cloud.fillCircle(32, -176, 24)
    cloud.fillRoundedRect(-56, -178, 112, 28, 14)
    cloud.fillStyle(0xFFFFFF, 1)
    cloud.fillCircle(-6, -196, 16)
    island.add(cloud)
    for (let i = 0; i < 6; i++) {
      const drop = this.add.rectangle(-40 + i * 16, -150, 4, 14, 0x60A5FA, 1)
      island.add(drop)
      this.tweens.add({ targets: drop, y: -20, alpha: { from: 1, to: 0 }, duration: 800, delay: i * 130, repeat: -1 })
    }
    // Floating letters.
    ;['A', 'B', 'C'].forEach((letter, i) => {
      const t = this.add.text(-110 + i * 26, -120 + (i % 2) * 18, letter, {
        ...textStyle(26, '#FFFFFF'), stroke: '#DB2777', strokeThickness: 6,
      }).setOrigin(0.5)
      island.add(t)
      this.tweens.add({ targets: t, y: t.y - 14, angle: { from: -10, to: 10 }, duration: 1100 + i * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
    })
  }

  // ---------- HUD ----------

  private refreshState() {
    const state = useGameStore.getState()

    this.islands.forEach((view) => {
      const world = getWorld(view.module)
      const progress = state.progress[view.module]
      const nextNode = getNextPlayableNode(view.module, progress.completedNodeIds)
      view.complete = progress.completedNodeIds.length === world.nodes.length
      view.nextTitle = nextNode?.title ?? ''
      world.nodes.forEach((node, nodeIndex) => {
        const star = view.progressStars[nodeIndex]
        if (progress.completedNodeIds.includes(node.id)) star.setText('★').setColor('#FFD23F')
        else if (node.order <= progress.unlockedNodeCount) star.setText('☆').setColor('#FFFFFF')
        else star.setText('☆').setColor('#C7C2E0').setAlpha(0.7)
      })
    })
  }

  private select(index: number, silent = false) {
    const changed = index !== this.selectedIndex
    this.selectedIndex = index
    this.islands.forEach((view, viewIndex) => {
      const selected = viewIndex === index
      view.glow.setAlpha(selected ? 1 : 0)
      view.goButton.setVisible(selected)
      this.tweens.add({ targets: view.island, scale: selected ? 1.08 : 0.94, duration: 260, ease: 'Back.easeOut' })
      if (selected) {
        view.goButton.setScale(0.4)
        this.tweens.add({ targets: view.goButton, scale: 1, duration: 300, ease: 'Back.easeOut' })
      }
    })
    const view = this.islands[index]
    if (!this.tara) return
    const land = () => {
      if (silent && !changed) return
      const world = getWorld(view.module)
      this.tara.say(view.complete
        ? `${world.name} is complete! 🏆\nPlay again any time!`
        : `${world.name}!\nNext: ${view.nextTitle}`)
    }
    if (changed || !silent) {
      audioManager.playEffect('move')
      this.tara.hop(view.x, view.y - 200, land)
    }
  }

  private confirmSelection() {
    if (this.transitioning) return
    const module = WORLD_ORDER[this.selectedIndex]
    const state = useGameStore.getState()
    const node = getNextPlayableNode(module, state.progress[module].completedNodeIds)
    if (!node) return

    const world = getWorld(module)
    this.transitioning = true
    audioManager.playEffect('success')
    this.tara.cheer()
    state.startNode(module, node.id)
    this.releaseBindings()
    const view = this.islands[this.selectedIndex]
    this.cameras.main.zoomTo(1.6, 450, 'Cubic.easeIn')
    this.cameras.main.pan(view.x, view.y - 40, 450, 'Cubic.easeIn')
    this.time.delayedCall(380, () => this.cameras.main.fadeOut(200, 255, 255, 255))
    this.time.delayedCall(600, () => this.scene.start(world.sceneKey))
  }

  private releaseBindings() {
    inputManager.setControlProfile(null)
    this.cleanupInput?.()
    this.cleanupInput = null
    this.unsubscribeStore?.()
    this.unsubscribeStore = null
  }

  private openScene(key: 'CompanionScene' | 'LearningHubScene' | 'RelaxationHubScene') {
    if (this.transitioning) return
    this.transitioning = true
    this.releaseBindings()
    this.cameras.main.fadeOut(220, 255, 255, 255)
    this.time.delayedCall(230, () => this.scene.start(key))
  }

  private syncAudio() {
    const state = useGameStore.getState()
    audioManager.setMuted(state.isMuted)
    audioManager.setVolume(state.volume)
  }
}
