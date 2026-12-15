// Content and question rules for the Tiny Stars area (ages 3 to 5).
// Plain data and pure functions only, so scripts/verify-early-learning.ts can check it in Node.

export interface LetterCard {
  letter: string
  word: string
  emoji: string
  /** Read aloud when the card is opened. */
  phrase: string
}

// Pictures use emoji that older phones already have. Newer ones would show as an empty box there.
const LETTER_WORDS: Array<[letter: string, word: string, emoji: string]> = [
  ['A', 'Apple', '🍎'], ['B', 'Ball', '⚽'], ['C', 'Cat', '🐱'], ['D', 'Dog', '🐶'], ['E', 'Egg', '🥚'],
  ['F', 'Fish', '🐟'], ['G', 'Grapes', '🍇'], ['H', 'Hat', '🎩'], ['I', 'Ice cream', '🍦'], ['J', 'Jeans', '👖'],
  ['K', 'Key', '🔑'], ['L', 'Lion', '🦁'], ['M', 'Moon', '🌙'], ['N', 'Nose', '👃'], ['O', 'Octopus', '🐙'],
  ['P', 'Pizza', '🍕'], ['Q', 'Queen', '👸'], ['R', 'Rainbow', '🌈'], ['S', 'Sun', '🌞'], ['T', 'Tiger', '🐯'],
  ['U', 'Umbrella', '☔'], ['V', 'Violin', '🎻'], ['W', 'Whale', '🐳'], ['X', 'Box', '📦'], ['Y', 'Yarn', '🧶'],
  ['Z', 'Zebra', '🦓'],
]

export const LETTER_CARDS: LetterCard[] = LETTER_WORDS.map(([letter, word, emoji]) => ({
  letter,
  word,
  emoji,
  // Very few easy words start with X, so it is taught by its ending sound.
  phrase: letter === 'X' ? 'X is at the end of box' : `${letter} is for ${word.toLowerCase()}`,
}))

export const NUMBER_WORDS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty',
]

export interface CountableThing {
  emoji: string
  one: string
  many: string
}

export const COUNTABLES: CountableThing[] = [
  { emoji: '🍎', one: 'apple', many: 'apples' },
  { emoji: '🐥', one: 'chick', many: 'chicks' },
  { emoji: '🍪', one: 'cookie', many: 'cookies' },
  { emoji: '🎈', one: 'balloon', many: 'balloons' },
  { emoji: '🐟', one: 'fish', many: 'fish' },
  { emoji: '🍓', one: 'strawberry', many: 'strawberries' },
  { emoji: '🦋', one: 'butterfly', many: 'butterflies' },
  { emoji: '🚗', one: 'car', many: 'cars' },
  { emoji: '🧁', one: 'cupcake', many: 'cupcakes' },
  { emoji: '🐸', one: 'frog', many: 'frogs' },
]

export function nameFor(thing: CountableThing, amount: number) {
  return amount === 1 ? thing.one : thing.many
}

// ---------- Question rules ----------

function randomInt(min: number, max: number) {
  return min + Math.floor(Math.random() * (max - min + 1))
}

export function shuffled<T>(items: readonly T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = randomInt(0, i)
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

/** Three different numbers close to the answer, never below 1. */
export function numberChoices(answer: number): number[] {
  const nearby = [answer - 2, answer - 1, answer + 1, answer + 2].filter((value) => value >= 1)
  return shuffled([answer, ...shuffled(nearby).slice(0, 2)])
}

export const COUNT_ROUNDS = 6

/** Starts with 1 to 3 things and grows gently to 10. */
export function countTarget(round: number) {
  const ranges = [[1, 2], [2, 3], [3, 5], [4, 5], [5, 7], [7, 10]]
  const [min, max] = ranges[Math.min(round, ranges.length - 1)]
  return randomInt(min, max)
}

export interface SnackProblem {
  a: number
  b: number
  operator: '+' | '-'
  answer: number
}

export const SNACK_ROUNDS = 6

/** Four picture additions (up to 5, then up to 8), then two take-aways within 5. */
export function snackProblem(round: number): SnackProblem {
  if (round >= 4) {
    const a = randomInt(3, 5)
    const b = randomInt(1, a - 1)
    return { a, b, operator: '-', answer: a - b }
  }
  const a = round === 0 ? randomInt(1, 2) : randomInt(1, round < 2 ? 3 : 4)
  const b = round === 0 ? 1 : randomInt(1, round < 2 ? 2 : 4)
  return { a, b, operator: '+', answer: a + b }
}

export const TRAIN_ROUNDS = 6
export const TRAIN_CARS = 5

export interface TrainPuzzle {
  numbers: number[]
  missingIndex: number
  answer: number
}

/** Five numbers in a row with one missing. The first car is always shown as a starting point. */
export function trainPuzzle(round: number): TrainPuzzle {
  const start = round < 2 ? 1 : randomInt(1, round < 4 ? 4 : 6)
  const numbers = Array.from({ length: TRAIN_CARS }, (_, i) => start + i)
  const missingIndex = randomInt(1, TRAIN_CARS - 1)
  return { numbers, missingIndex, answer: numbers[missingIndex] }
}

export const LETTER_ROUNDS = 8

// Letters young children often mix up by shape or by name are never offered together.
const LOOKALIKES = ['BDEGPRTVZ', 'COQG', 'EFH', 'ILJT', 'MNW', 'UVWY', 'KX', 'AV', 'SZ', 'FS', 'AHJK', 'QU', 'IY']

export function isConfusing(a: string, b: string) {
  return LOOKALIKES.some((group) => group.includes(a) && group.includes(b))
}

export function letterChoices(answer: string, amount: number): string[] {
  const chosen = [answer]
  for (const { letter } of shuffled(LETTER_CARDS)) {
    if (chosen.length === amount) break
    if (letter !== answer && !isConfusing(letter, answer)) chosen.push(letter)
  }
  return shuffled(chosen)
}

// ---------- Tracing shapes ----------

export type TracePoint = [x: number, y: number]
export type TraceStroke = TracePoint[]

/** Points along an ellipse. 0 degrees is right and 90 is down; a falling angle draws counterclockwise. */
function arc(cx: number, cy: number, rx: number, ry: number, from: number, to: number): TracePoint[] {
  const steps = Math.max(4, Math.ceil(Math.abs(to - from) / 12))
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180
    return [cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]
  })
}

const OVAL = arc(50, 50, 42, 50, -90, -450)
const P_BOWL: TraceStroke = [[15, 0], [50, 0], ...arc(50, 27, 32, 27, -90, 90), [15, 54]]

/** Every shape lives in a 100 x 100 box, with strokes in the order children are taught to write them. */
export const TRACE_SHAPES: Record<string, TraceStroke[]> = {
  A: [[[50, 0], [10, 100]], [[50, 0], [90, 100]], [[25, 62], [75, 62]]],
  B: [
    [[15, 0], [15, 100]],
    [[15, 0], [45, 0], ...arc(45, 25, 30, 25, -90, 90), [15, 50]],
    [[15, 50], [50, 50], ...arc(50, 75, 33, 25, -90, 90), [15, 100]],
  ],
  C: [arc(55, 50, 42, 50, -50, -310)],
  D: [[[15, 0], [15, 100]], [[15, 0], [40, 0], ...arc(40, 50, 48, 50, -90, 90), [15, 100]]],
  E: [[[15, 0], [15, 100]], [[15, 0], [82, 0]], [[15, 50], [70, 50]], [[15, 100], [82, 100]]],
  F: [[[15, 0], [15, 100]], [[15, 0], [82, 0]], [[15, 50], [70, 50]]],
  G: [[...arc(52, 50, 42, 50, -50, -360), [58, 50]]],
  H: [[[15, 0], [15, 100]], [[85, 0], [85, 100]], [[15, 50], [85, 50]]],
  I: [[[50, 0], [50, 100]], [[25, 0], [75, 0]], [[25, 100], [75, 100]]],
  J: [[[65, 0], [65, 70], ...arc(40, 70, 25, 30, 0, 180)]],
  K: [[[15, 0], [15, 100]], [[82, 0], [15, 55]], [[36, 38], [85, 100]]],
  L: [[[20, 0], [20, 100], [82, 100]]],
  M: [[[10, 0], [10, 100]], [[10, 0], [50, 65], [90, 0]], [[90, 0], [90, 100]]],
  N: [[[15, 0], [15, 100]], [[15, 0], [85, 100]], [[85, 0], [85, 100]]],
  O: [OVAL],
  P: [[[15, 0], [15, 100]], P_BOWL],
  Q: [OVAL, [[60, 70], [92, 102]]],
  R: [[[15, 0], [15, 100]], P_BOWL, [[45, 54], [85, 100]]],
  S: [[...arc(50, 25, 33, 25, -30, -270), ...arc(50, 75, 35, 25, -90, 150)]],
  T: [[[50, 0], [50, 100]], [[10, 0], [90, 0]]],
  U: [[[15, 0], [15, 62], ...arc(50, 62, 35, 38, 180, 0), [85, 0]]],
  V: [[[10, 0], [50, 100], [90, 0]]],
  W: [[[5, 0], [28, 100], [50, 30], [72, 100], [95, 0]]],
  X: [[[12, 0], [88, 100]], [[88, 0], [12, 100]]],
  Y: [[[12, 0], [50, 50]], [[88, 0], [50, 50]], [[50, 50], [50, 100]]],
  Z: [[[12, 0], [88, 0], [12, 100], [88, 100]]],
  0: [arc(50, 50, 36, 50, -90, -450)],
  1: [[[30, 20], [52, 0], [52, 100]]],
  2: [[...arc(50, 27, 33, 27, -170, 20), [15, 100], [85, 100]]],
  3: [[...arc(46, 25, 31, 25, -150, 90), ...arc(46, 75, 35, 25, -90, 150)]],
  4: [[[60, 0], [12, 65], [88, 65]], [[62, 30], [62, 100]]],
  5: [[[25, 0], [22, 45], ...arc(47, 68, 36, 32, -135, 150)], [[25, 0], [80, 0]]],
  6: [[[68, 0], [42, 20], [24, 45], ...arc(50, 70, 33, 30, -180, -540)]],
  7: [[[15, 0], [85, 0], [40, 100]]],
  8: [[...arc(50, 25, 28, 25, -90, -270), ...arc(50, 75, 34, 25, -90, 270), ...arc(50, 25, 28, 25, 90, -90)]],
  9: [[...arc(50, 30, 32, 30, 0, -360), [72, 100]]],
}

export const TRACE_LETTERS = LETTER_CARDS.map((card) => card.letter)
export const TRACE_NUMBERS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
