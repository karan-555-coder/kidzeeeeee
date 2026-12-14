import type { GameActivity } from '../config/gameContent'

export type PinyinActivity = Extract<GameActivity, 'listen' | 'picture'>

export interface PinyinQuestion {
  pinyin: string
  image: string
  options: string[]
  correctIndex: number
  activity: PinyinActivity
}

// Letters with Indian-flavoured picture clues, grouped by difficulty level.
const PINYIN_DATA = [
  // Lv1: Vowels
  { pinyin: 'A', image: '🥭', level: 1 }, // aam (mango)
  { pinyin: 'E', image: '🐘', level: 1 }, // elephant
  { pinyin: 'I', image: '🍦', level: 1 }, // ice cream
  { pinyin: 'O', image: '🦉', level: 1 }, // owl
  { pinyin: 'U', image: '☂️', level: 1 }, // umbrella
  // Lv2
  { pinyin: 'B', image: '🏏', level: 2 }, // bat
  { pinyin: 'P', image: '🦚', level: 2 }, // peacock
  { pinyin: 'M', image: '🐒', level: 2 }, // monkey
  { pinyin: 'F', image: '🐟', level: 2 }, // fish
  // Lv3
  { pinyin: 'D', image: '🪔', level: 3 }, // diya
  { pinyin: 'T', image: '🐯', level: 3 }, // tiger
  { pinyin: 'N', image: '🥥', level: 3 }, // nariyal / nut
  { pinyin: 'L', image: '🦁', level: 3 }, // lion
  // Lv4
  { pinyin: 'G', image: '🐐', level: 4 }, // goat
  { pinyin: 'K', image: '🪁', level: 4 }, // kite
  { pinyin: 'H', image: '🏠', level: 4 }, // house
  // Lv5
  { pinyin: 'J', image: '🧃', level: 5 }, // juice
  { pinyin: 'Q', image: '👑', level: 5 }, // queen
  { pinyin: 'R', image: '🌈', level: 5 }, // rainbow
  // Lv6
  { pinyin: 'S', image: '🐍', level: 6 }, // snake
  { pinyin: 'C', image: '🐄', level: 6 }, // cow
  { pinyin: 'W', image: '🍉', level: 6 }, // watermelon
  { pinyin: 'Z', image: '🦓', level: 6 }, // zebra
  { pinyin: 'V', image: '🚐', level: 6 }, // van
  { pinyin: 'Y', image: '🧘', level: 6 }, // yoga
  // Lv7
  { pinyin: 'X', image: '❌', level: 7 }, // x mark
]

export class PinyinGenerator {
  generate(level: number, activity: PinyinActivity = 'listen'): PinyinQuestion {
    const pool = PINYIN_DATA.filter((p) => p.level <= level)
    const candidates = pool.length > 0 ? pool : PINYIN_DATA
    const correct = candidates[Math.floor(Math.random() * candidates.length)]

    const wrongPool = candidates.filter((p) => p.pinyin !== correct.pinyin)
    const wrongs = this.shuffle(wrongPool).slice(0, 3).map((p) => p.pinyin)

    const options = this.shuffle([correct.pinyin, ...wrongs])
    const correctIndex = options.indexOf(correct.pinyin)

    return {
      pinyin: correct.pinyin,
      image: correct.image,
      options,
      correctIndex,
      activity,
    }
  }

  getAllByLevel(level: number) {
    return PINYIN_DATA.filter((p) => p.level === level)
  }

  private shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]]
    }
    return arr
  }
}

export const pinyinGenerator = new PinyinGenerator()