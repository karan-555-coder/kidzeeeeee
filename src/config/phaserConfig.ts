import Phaser from 'phaser'
import { BootScene } from '../scenes/BootScene'
import { IntroScene } from '../scenes/IntroScene'
import { AdventureMapScene } from '../scenes/AdventureMapScene'
import { MathGardenScene } from '../scenes/MathGardenScene'
import { ForestCompareScene } from '../scenes/ForestCompareScene'
import { SoundHarborScene } from '../scenes/SoundHarborScene'
import { RewardScene } from '../scenes/RewardScene'
import { CompanionScene } from '../scenes/CompanionScene'
import { LearningHubScene } from '../scenes/LearningHubScene'
import { LearningQuestScene } from '../scenes/LearningQuestScene'
import { RelaxationHubScene } from '../scenes/RelaxationHubScene'
import { ThunderFlightScene } from '../scenes/ThunderFlightScene'
import { TinyRaceScene } from '../scenes/TinyRaceScene'
import { RainbowBlocksScene } from '../scenes/RainbowBlocksScene'
import { WhackAMoleScene } from '../scenes/WhackAMoleScene'
import { VibeMatchScene } from '../scenes/VibeMatchScene'
import { BeatBubblesScene } from '../scenes/BeatBubblesScene'
import { NumberMergeScene } from '../scenes/NumberMergeScene'
import { WordDetectiveScene } from '../scenes/WordDetectiveScene'
import { MathDashScene } from '../scenes/MathDashScene'
import { ColourSortScene } from '../scenes/ColourSortScene'

export function createPhaserConfig(parent: string | HTMLElement): Phaser.Types.Core.GameConfig {
  return {
    type: Phaser.AUTO,
    parent,
    backgroundColor: '#FFF8E1',
    transparent: true,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 1280,
      height: 720,
    },
    scene: [BootScene, IntroScene, AdventureMapScene, MathGardenScene, ForestCompareScene, SoundHarborScene, RewardScene, CompanionScene, LearningHubScene, LearningQuestScene, RelaxationHubScene, ThunderFlightScene, WhackAMoleScene, RainbowBlocksScene, TinyRaceScene, VibeMatchScene, BeatBubblesScene, NumberMergeScene, WordDetectiveScene, MathDashScene, ColourSortScene],
    input: {
      gamepad: true,
      keyboard: true,
      mouse: true,
      touch: true,
      activePointers: 2,
      windowEvents: true,
    },
    render: {
      pixelArt: false,
      antialias: true,
    },
  }
}