import Phaser from 'phaser'
import { audioManager } from '../audio/AudioManager'
import { GameAction, inputManager } from '../input/InputManager'
import { CONTROL_PROFILES } from '../input/controlProfiles'
import { createTara } from '../ui/mascot'
import { confetti, enableTapSparkles, FONT, textStyle } from '../ui/theme'
import { onStage, stage } from '../ui/stage'

// Animated title screen: twilight sky, Tara flies in, the logo bounces in
// letter by letter in rainbow colors, and fireworks pop in the background.

const LOGO = 'LilGoat'
const RAINBOW = ['#FF4F9A', '#FF9F1C', '#FACC15', '#4ADE80', '#38BDF8', '#A78BFA']

export class IntroScene extends Phaser.Scene {
  private leaving = false
  private cleanupInput: (() => void) | null = null

  constructor() {
    super({ key: 'IntroScene' })
  }

  create() {
    const { width, height, left, top, right, bottom, fullWidth, fullHeight, portrait } = stage(this)
    const logoY = portrait ? 540 : 390
    this.leaving = false
    inputManager.setControlProfile(CONTROL_PROFILES.intro)
    enableTapSparkles(this)

    // Twilight gradient + twinkling stars.
    const sky = this.add.graphics()
    onStage(this, (area) => {
      sky.clear()
      sky.fillGradientStyle(0x3B0764, 0x3B0764, 0xF472B6, 0xFDBA74, 1)
      sky.fillRect(area.left, area.top, area.fullWidth, area.fullHeight)
    })
    for (let i = 0; i < 60; i++) {
      const star = this.add.circle(Phaser.Math.Between(left, right), Phaser.Math.Between(top, top + fullHeight * 0.7), Phaser.Math.FloatBetween(1, 3), 0xFFFFFF, 0.8)
      this.tweens.add({ targets: star, alpha: { from: 0.1, to: 1 }, duration: Phaser.Math.Between(600, 1800), delay: Phaser.Math.Between(0, 1500), yoyo: true, repeat: -1 })
    }

    // Moon and soft hills.
    // The crescent is one shape: the outer edge of a circle, then back along the edge of the circle cut out of it.
    const bite = Math.atan2(-18, 25)
    const moon = this.add.graphics({ y: top + (portrait ? 40 : 0) })
    moon.fillStyle(0xFFF7D6, 1)
    moon.beginPath()
    moon.arc(width - 170, 140, 58, bite + 1.04, bite - 1.04)
    moon.arc(width - 145, 122, 50, bite - 1.6, bite + 1.6, true)
    moon.closePath()
    moon.fillPath()
    const hills = this.add.graphics()
    hills.fillStyle(0x7C3AED, 0.55)
    hills.fillEllipse(left + fullWidth * 0.25, bottom + 40, fullWidth * 0.9, 300)
    hills.fillStyle(0x5B21B6, 0.75)
    hills.fillEllipse(left + fullWidth * 0.8, bottom + 70, fullWidth * 0.9, 300)

    // Shooting stars and fireworks.
    this.time.addEvent({ delay: 1400, loop: true, callback: () => this.shootingStar() })
    this.time.addEvent({
      delay: 900,
      loop: true,
      callback: () => confetti(this, Phaser.Math.Between(150, width - 150), Phaser.Math.Between(90, portrait ? 440 : 300), 26),
    })

    // Tara flies in with a spin.
    const tara = createTara(this, width / 2, bottom + 120, portrait ? 1.8 : 1.5)
    this.tweens.add({
      targets: tara.container,
      y: logoY - (portrait ? 220 : 180),
      angle: 720,
      duration: 1300,
      ease: 'Back.easeOut',
      onComplete: () => {
        tara.container.setAngle(0)
        tara.say('Hi! I am Tara ⭐\nLet\'s learn and play!', 5000)
      },
    })

    // Logo letters bounce in one by one.
    const letters = LOGO.split('').map((char) => this.add.text(0, 0, char, {
      fontFamily: FONT,
      fontSize: '104px',
      fontStyle: 'bold',
      color: '#FFFFFF',
      stroke: '#2B2350',
      strokeThickness: 12,
      shadow: { offsetX: 0, offsetY: 8, color: 'rgba(43,35,80,0.5)', blur: 0, fill: true, stroke: true },
    }).setOrigin(0.5))
    const letterWidth = (letter: Phaser.GameObjects.Text) => (letter.text === ' ' ? 34 : letter.width - 10)
    const totalWidth = letters.reduce((sum, letter) => sum + letterWidth(letter), 0)
    let cursorX = width / 2 - totalWidth / 2
    letters.forEach((letter, index) => {
      const w = letterWidth(letter)
      letter.setPosition(cursorX + w / 2, logoY).setColor(RAINBOW[index % RAINBOW.length]).setScale(0).setAngle(-30)
      cursorX += w
      this.tweens.add({
        targets: letter,
        scale: 1,
        angle: 0,
        delay: 900 + index * 90,
        duration: 480,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.tweens.add({ targets: letter, y: logoY - 12, duration: 700, delay: index * 80, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })
        },
      })
    })

    const tagline = this.add.text(width / 2, logoY + 88, '✨  Learn  ·  Play  ·  Explore  ✨', {
      ...textStyle(30, '#FFFFFF'),
      stroke: '#2B2350',
      strokeThickness: 6,
    }).setOrigin(0.5).setAlpha(0)
    this.tweens.add({ targets: tagline, alpha: 1, y: logoY + 78, delay: 2000, duration: 600 })

    // Pulsing start button.
    const start = this.add.container(width / 2, portrait ? height - 440 : 580).setAlpha(0)
    const g = this.add.graphics()
    g.fillStyle(0x9D174D, 1)
    g.fillRoundedRect(-170, -32, 340, 72, 36)
    g.fillStyle(0xFF4F9A, 1)
    g.fillRoundedRect(-170, -38, 340, 72, 36)
    g.fillStyle(0xFFFFFF, 0.3)
    g.fillRoundedRect(-150, -32, 300, 20, 10)
    g.lineStyle(4, 0xFFFFFF, 1)
    g.strokeRoundedRect(-170, -38, 340, 72, 36)
    const label = this.add.text(0, -2, 'Tap to start  ▶', textStyle(32, '#FFFFFF')).setOrigin(0.5)
    start.add([g, label])
    this.tweens.add({ targets: start, alpha: 1, delay: 2300, duration: 400 })
    this.tweens.add({ targets: start, scale: { from: 1, to: 1.08 }, delay: 2300, duration: 650, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' })

    this.input.once('pointerdown', () => this.time.delayedCall(250, () => this.leave(tara.container)))
    this.cleanupInput = inputManager.onInput((action) => {
      if (action === GameAction.CONFIRM || action === GameAction.OPTION_1) this.leave(tara.container)
    })
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      inputManager.setControlProfile(null)
      this.cleanupInput?.()
      this.cleanupInput = null
    })
    this.cameras.main.fadeIn(400)
  }

  private shootingStar() {
    const { width } = stage(this)
    const x = Phaser.Math.Between(width * 0.2, width)
    const star = this.add.text(x, -20, '✦', { fontSize: '22px', color: '#FFFFFF', fontFamily: FONT }).setOrigin(0.5)
    const trail = this.add.rectangle(x, -20, 80, 3, 0xFFFFFF, 0.6).setOrigin(1, 0.5).setAngle(-35)
    this.tweens.add({
      targets: [star, trail],
      x: x - 360,
      y: 260,
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeIn',
      onComplete: () => { star.destroy(); trail.destroy() },
    })
  }

  private leave(tara: Phaser.GameObjects.Container) {
    if (this.leaving) return
    this.leaving = true
    void audioManager.unlock()
    audioManager.playEffect('success')
    // Tara zooms off to the islands.
    this.tweens.add({ targets: tara, y: -200, scale: 0.6, angle: 360, duration: 600, ease: 'Back.easeIn' })
    this.cameras.main.flash(250, 255, 255, 255)
    this.time.delayedCall(450, () => {
      this.cameras.main.fadeOut(300, 255, 255, 255)
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('AdventureMapScene'))
    })
  }
}
