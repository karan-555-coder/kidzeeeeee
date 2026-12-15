import assert from 'node:assert/strict'
import {
  COUNT_ROUNDS,
  countTarget,
  isConfusing,
  LETTER_CARDS,
  LETTER_ROUNDS,
  letterChoices,
  NUMBER_WORDS,
  numberChoices,
  SNACK_ROUNDS,
  snackProblem,
  TRACE_LETTERS,
  TRACE_NUMBERS,
  TRACE_SHAPES,
  TRAIN_ROUNDS,
  trainPuzzle,
} from '../src/config/earlyLearning.ts'

const iterations = 1_000

function verifyChoices(choices: number[], answer: number, label: string) {
  assert.equal(choices.length, 3, `${label} must offer three choices`)
  assert.equal(new Set(choices).size, 3, `${label} choices must be unique`)
  assert.ok(choices.includes(answer), `${label} must include the answer`)
  assert.ok(choices.every((choice) => choice >= 1), `${label} choices must be at least 1`)
}

assert.equal(LETTER_CARDS.map((card) => card.letter).join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
for (const card of LETTER_CARDS) {
  const matches = card.letter === 'X' ? card.word.endsWith('x') : card.word.startsWith(card.letter)
  assert.ok(matches, `${card.word} does not teach ${card.letter}`)
}
assert.equal(NUMBER_WORDS.length, 21)

for (let iteration = 0; iteration < iterations; iteration += 1) {
  for (let round = 0; round < COUNT_ROUNDS; round += 1) {
    const target = countTarget(round)
    assert.ok(target >= 1 && target <= 10, 'counting stays within 1 to 10')
    verifyChoices(numberChoices(target), target, 'counting')
  }
  for (let round = 0; round < SNACK_ROUNDS; round += 1) {
    const { a, b, operator, answer } = snackProblem(round)
    assert.equal(answer, operator === '+' ? a + b : a - b)
    assert.ok(a >= 1 && a <= 5 && b >= 1 && b <= 5, 'snack groups must fit on a plate')
    assert.ok(answer >= 1 && answer <= 8, 'snack answers stay within 1 to 8')
    verifyChoices(numberChoices(answer), answer, 'snack math')
  }
  for (let round = 0; round < TRAIN_ROUNDS; round += 1) {
    const { numbers, missingIndex, answer } = trainPuzzle(round)
    assert.ok(numbers.every((value, i) => i === 0 || value === numbers[i - 1] + 1), 'train numbers must count up')
    assert.ok(numbers[0] >= 1 && numbers[numbers.length - 1] <= 10, 'train stays within 1 to 10')
    assert.ok(missingIndex > 0, 'the first car is always visible')
    assert.equal(numbers[missingIndex], answer)
  }
}

for (let iteration = 0; iteration < 100; iteration += 1) {
  for (const { letter } of LETTER_CARDS) {
    for (const amount of [3, 4]) {
      const choices = letterChoices(letter, amount)
      assert.equal(choices.length, amount, `${letter} needs ${amount} choices`)
      assert.equal(new Set(choices).size, amount, `${letter} choices must be unique`)
      assert.ok(choices.includes(letter))
      assert.ok(choices.every((choice) => choice === letter || !isConfusing(choice, letter)), `${letter} has a lookalike choice`)
    }
  }
}
assert.ok(LETTER_ROUNDS <= LETTER_CARDS.length)

for (const character of [...TRACE_LETTERS, ...TRACE_NUMBERS]) {
  const strokes = TRACE_SHAPES[character]
  assert.ok(strokes?.length, `${character} has no tracing shape`)
  for (const stroke of strokes) {
    assert.ok(stroke.length >= 2, `${character} has an empty stroke`)
    for (const [x, y] of stroke) {
      assert.ok(x >= 0 && x <= 100 && y >= -0.01 && y <= 103, `${character} leaves its tracing box at ${x},${y}`)
    }
  }
}

console.log(`Early learning verification passed: ${LETTER_CARDS.length} letters, ${Object.keys(TRACE_SHAPES).length} tracing shapes.`)
