export type LearningModuleId = 'pinyin' | 'hanzi' | 'english-word' | 'english-phrase' | 'poetry'

export interface LearningImageAsset {
  key: string
  path: string
}

export const LEARNING_IMAGE_ASSETS: LearningImageAsset[] = [
  { key: 'learning-boy', path: 'assets/openmoji/boy.svg' },
  { key: 'learning-woman', path: 'assets/openmoji/woman.svg' },
  { key: 'learning-waving-hand', path: 'assets/openmoji/waving-hand.svg' },
  { key: 'learning-school', path: 'assets/openmoji/school.svg' },
  { key: 'learning-books', path: 'assets/openmoji/books.svg' },
  { key: 'learning-apple', path: 'assets/openmoji/red-apple.svg' },
  { key: 'learning-watermelon', path: 'assets/openmoji/watermelon.svg' },
  { key: 'learning-pizza', path: 'assets/openmoji/pizza.svg' },
  { key: 'learning-dog', path: 'assets/openmoji/dog.svg' },
  { key: 'learning-cat', path: 'assets/openmoji/cat.svg' },
  { key: 'learning-fox', path: 'assets/openmoji/fox.svg' },
  { key: 'learning-car', path: 'assets/openmoji/car.svg' },
  { key: 'learning-bus', path: 'assets/openmoji/bus.svg' },
  { key: 'learning-bicycle', path: 'assets/openmoji/bicycle.svg' },
  { key: 'learning-sunrise', path: 'assets/openmoji/sunrise.svg' },
  { key: 'learning-beach', path: 'assets/openmoji/beach.svg' },
]

export interface LearningQuestion {
  id: string
  imageKey: string
  prompt: string
  clue: string
  answer: string
  options: string[]
  spokenText: string
  language: 'en-IN'
}

export interface LearningModuleDefinition {
  id: LearningModuleId
  shortName: string
  name: string
  description: string
  accentColor: number
  accentHex: string
  sessionQuestions: number
  questions: LearningQuestion[]
}

export const LEARNING_MODULE_ORDER: LearningModuleId[] = [
  'pinyin',
  'hanzi',
  'english-word',
  'english-phrase',
  'poetry',
]

interface LearningQuestionSeed {
  imageKey: string
  prompt: string
  clue: string
  answer: string
  spokenText: string
  language: 'en-IN'
}

// Each item is combined with different distractors and option orders, so rounds do not repeat in a fixed cycle.
function createQuestionBank(prefix: string, seeds: LearningQuestionSeed[]): LearningQuestion[] {
  const answers = seeds.map((seed) => seed.answer)
  return seeds.flatMap((seed, seedIndex) => {
    return Array.from({ length: 3 }, (_, variantIndex) => {
      const distractors = answers.filter((answer) => answer !== seed.answer)
      const first = distractors[(seedIndex * 5 + variantIndex * 3) % distractors.length]
      const secondIndex = (seedIndex * 7 + variantIndex * 5 + 1) % distractors.length
      const secondCandidate = distractors[secondIndex]
      const second = secondCandidate === first
        ? distractors[(secondIndex + 1) % distractors.length]
        : secondCandidate
      const options = [first, second]
      options.splice((seedIndex + variantIndex) % 3, 0, seed.answer)
      return {
        id: `${prefix}-${seedIndex + 1}-${variantIndex + 1}`,
        imageKey: seed.imageKey,
        prompt: seed.prompt,
        clue: seed.clue,
        answer: seed.answer,
        options,
        spokenText: seed.spokenText,
        language: seed.language,
      }
    })
  })
}

export const LEARNING_MODULES: Record<LearningModuleId, LearningModuleDefinition> = {
  pinyin: {
    id: 'pinyin',
    shortName: 'Aa',
    name: 'Letter Sounds',
    description: 'Look at the picture and find its first letter',
    accentColor: 0xD7567F,
    accentHex: '#D7567F',
    sessionQuestions: 5,
    questions: createQuestionBank('phonics', [
      { imageKey: 'learning-apple', prompt: 'Which letter does it start with?', clue: 'A red, round fruit. A for...', answer: 'A', spokenText: 'A for apple', language: 'en-IN' },
      { imageKey: 'learning-bus', prompt: 'Which letter does it start with?', clue: 'It takes children to school.', answer: 'B', spokenText: 'B for bus', language: 'en-IN' },
      { imageKey: 'learning-cat', prompt: 'Which letter does it start with?', clue: 'It says meow.', answer: 'C', spokenText: 'C for cat', language: 'en-IN' },
      { imageKey: 'learning-dog', prompt: 'Which letter does it start with?', clue: 'It says woof and guards the house.', answer: 'D', spokenText: 'D for dog', language: 'en-IN' },
      { imageKey: 'learning-fox', prompt: 'Which letter does it start with?', clue: 'It has a fluffy tail.', answer: 'F', spokenText: 'F for fox', language: 'en-IN' },
      { imageKey: 'learning-waving-hand', prompt: 'Which letter does it start with?', clue: 'We wave it to say namaste and hello.', answer: 'H', spokenText: 'H for hand', language: 'en-IN' },
      { imageKey: 'learning-pizza', prompt: 'Which letter does it start with?', clue: 'Round food cut into slices.', answer: 'P', spokenText: 'P for pizza', language: 'en-IN' },
      { imageKey: 'learning-school', prompt: 'Which letter does it start with?', clue: 'Children learn here.', answer: 'S', spokenText: 'S for school', language: 'en-IN' },
      { imageKey: 'learning-woman', prompt: 'Which letter does it start with?', clue: 'She teaches us in class.', answer: 'T', spokenText: 'T for teacher', language: 'en-IN' },
      { imageKey: 'learning-watermelon', prompt: 'Which letter does it start with?', clue: 'Big, green and sweet in summer.', answer: 'W', spokenText: 'W for watermelon', language: 'en-IN' },
      { imageKey: 'learning-beach', prompt: 'Which letter does it start with?', clue: 'Sea waves near Goa and Chennai.', answer: 'O', spokenText: 'O for ocean', language: 'en-IN' },
      { imageKey: 'learning-books', prompt: 'Which letter does it start with?', clue: 'A book full of stories.', answer: 'R', spokenText: 'R for read', language: 'en-IN' },
    ]),
  },
  hanzi: {
    id: 'hanzi',
    shortName: '♫',
    name: 'Rhyme Time',
    description: 'Find the word that rhymes',
    accentColor: 0x3F8DE3,
    accentHex: '#3F8DE3',
    sessionQuestions: 5,
    questions: createQuestionBank('rhyme', [
      { imageKey: 'learning-cat', prompt: 'Which word rhymes with CAT?', clue: 'Cat ... you wear it on your head.', answer: 'hat', spokenText: 'cat, hat', language: 'en-IN' },
      { imageKey: 'learning-dog', prompt: 'Which word rhymes with DOG?', clue: 'Dog ... a green animal that hops.', answer: 'frog', spokenText: 'dog, frog', language: 'en-IN' },
      { imageKey: 'learning-fox', prompt: 'Which word rhymes with FOX?', clue: 'Fox ... you keep toys in it.', answer: 'box', spokenText: 'fox, box', language: 'en-IN' },
      { imageKey: 'learning-car', prompt: 'Which word rhymes with CAR?', clue: 'Car ... it twinkles at night.', answer: 'star', spokenText: 'car, star', language: 'en-IN' },
      { imageKey: 'learning-sunrise', prompt: 'Which word rhymes with SUN?', clue: 'Sun ... playing is so much...', answer: 'fun', spokenText: 'sun, fun', language: 'en-IN' },
      { imageKey: 'learning-waving-hand', prompt: 'Which word rhymes with HAND?', clue: 'Hand ... you find it on the beach.', answer: 'sand', spokenText: 'hand, sand', language: 'en-IN' },
      { imageKey: 'learning-school', prompt: 'Which word rhymes with SCHOOL?', clue: 'School ... you swim in it.', answer: 'pool', spokenText: 'school, pool', language: 'en-IN' },
      { imageKey: 'learning-boy', prompt: 'Which word rhymes with BOY?', clue: 'Boy ... you play with it.', answer: 'toy', spokenText: 'boy, toy', language: 'en-IN' },
      { imageKey: 'learning-beach', prompt: 'Which word rhymes with BEACH?', clue: 'Beach ... a soft, sweet fruit.', answer: 'peach', spokenText: 'beach, peach', language: 'en-IN' },
      { imageKey: 'learning-books', prompt: 'Which word rhymes with BOOK?', clue: 'Book ... Mummy likes to ... dal.', answer: 'cook', spokenText: 'book, cook', language: 'en-IN' },
      { imageKey: 'learning-bus', prompt: 'Which word rhymes with BUS?', clue: 'Bus ... come and play with...', answer: 'us', spokenText: 'bus, us', language: 'en-IN' },
    ]),
  },
  'english-word': {
    id: 'english-word',
    shortName: 'A',
    name: 'Word Island',
    description: 'Learn English words from pictures',
    accentColor: 0x36A968,
    accentHex: '#36A968',
    sessionQuestions: 5,
    questions: createQuestionBank('word', [
      { imageKey: 'learning-apple', prompt: 'Which word means this fruit?', clue: 'It is red and round.', answer: 'apple', spokenText: 'apple', language: 'en-IN' },
      { imageKey: 'learning-watermelon', prompt: 'Which word means this fruit?', clue: 'It is big, green and sweet.', answer: 'watermelon', spokenText: 'watermelon', language: 'en-IN' },
      { imageKey: 'learning-pizza', prompt: 'Which word means this food?', clue: 'It is round and has slices.', answer: 'pizza', spokenText: 'pizza', language: 'en-IN' },
      { imageKey: 'learning-dog', prompt: 'Which word means this animal?', clue: 'It says woof.', answer: 'dog', spokenText: 'dog', language: 'en-IN' },
      { imageKey: 'learning-cat', prompt: 'Which word means this animal?', clue: 'It says meow.', answer: 'cat', spokenText: 'cat', language: 'en-IN' },
      { imageKey: 'learning-fox', prompt: 'Which word means this animal?', clue: 'It has a fluffy tail.', answer: 'fox', spokenText: 'fox', language: 'en-IN' },
      { imageKey: 'learning-car', prompt: 'Which word means this vehicle?', clue: 'It drives on a road.', answer: 'car', spokenText: 'car', language: 'en-IN' },
      { imageKey: 'learning-bus', prompt: 'Which word means this vehicle?', clue: 'It takes many children to school.', answer: 'bus', spokenText: 'bus', language: 'en-IN' },
      { imageKey: 'learning-bicycle', prompt: 'Which word means this vehicle?', clue: 'You ride it with pedals.', answer: 'bicycle', spokenText: 'bicycle', language: 'en-IN' },
      { imageKey: 'learning-school', prompt: 'Which word means this place?', clue: 'Children learn here.', answer: 'school', spokenText: 'school', language: 'en-IN' },
      { imageKey: 'learning-books', prompt: 'Which word means this?', clue: 'We read them for stories.', answer: 'books', spokenText: 'books', language: 'en-IN' },
      { imageKey: 'learning-sunrise', prompt: 'Which word means this?', clue: 'It shines in the sky.', answer: 'sun', spokenText: 'sun', language: 'en-IN' },
      { imageKey: 'learning-beach', prompt: 'Which word means this place?', clue: 'It has sand and sea.', answer: 'beach', spokenText: 'beach', language: 'en-IN' },
      { imageKey: 'learning-boy', prompt: 'Which word means this child?', clue: 'He is a young male child.', answer: 'boy', spokenText: 'boy', language: 'en-IN' },
      { imageKey: 'learning-woman', prompt: 'Which word means this person?', clue: 'She is an adult woman.', answer: 'woman', spokenText: 'woman', language: 'en-IN' },
      { imageKey: 'learning-waving-hand', prompt: 'Which word means this?', clue: 'You wave it to say hello.', answer: 'hand', spokenText: 'hand', language: 'en-IN' },
    ]),
  },
  'english-phrase': {
    id: 'english-phrase',
    shortName: 'Hi',
    name: 'Phrase Station',
    description: 'Everyday English phrases',
    accentColor: 0xF28A19,
    accentHex: '#F28A19',
    sessionQuestions: 5,
    questions: createQuestionBank('phrase', [
      { imageKey: 'learning-waving-hand', prompt: 'How do you greet a friend?', clue: 'Wave your hand and say it.', answer: 'Hello!', spokenText: 'Hello!', language: 'en-IN' },
      { imageKey: 'learning-waving-hand', prompt: 'What do you say when leaving?', clue: 'Say it before you go.', answer: 'Goodbye!', spokenText: 'Goodbye!', language: 'en-IN' },
      { imageKey: 'learning-sunrise', prompt: 'What do you say in the morning?', clue: 'The sun is coming up.', answer: 'Good morning!', spokenText: 'Good morning!', language: 'en-IN' },
      { imageKey: 'learning-sunrise', prompt: 'What do you say before sleeping?', clue: 'Say it at bedtime.', answer: 'Good night!', spokenText: 'Good night!', language: 'en-IN' },
      { imageKey: 'learning-boy', prompt: 'How do you introduce yourself?', clue: 'Tell people your name.', answer: 'My name is Aarav.', spokenText: 'My name is Aarav.', language: 'en-IN' },
      { imageKey: 'learning-woman', prompt: 'How do you say thanks?', clue: 'Use it when someone helps you.', answer: 'Thank you!', spokenText: 'Thank you!', language: 'en-IN' },
      { imageKey: 'learning-woman', prompt: 'How do you answer "Thank you"?', clue: 'Say it after someone thanks you.', answer: "You're welcome!", spokenText: "You're welcome!", language: 'en-IN' },
      { imageKey: 'learning-school', prompt: 'What can you say before class?', clue: 'You are going to learn.', answer: "Let's go to school.", spokenText: "Let's go to school.", language: 'en-IN' },
      { imageKey: 'learning-school', prompt: 'What do you say to a teacher?', clue: 'Use it to be polite.', answer: 'Good morning, teacher!', spokenText: 'Good morning, teacher!', language: 'en-IN' },
      { imageKey: 'learning-bus', prompt: 'What can you say when you spot this?', clue: 'It is a school vehicle.', answer: 'I see a bus.', spokenText: 'I see a bus.', language: 'en-IN' },
      { imageKey: 'learning-car', prompt: 'What can you say about this?', clue: 'It has four wheels.', answer: 'This is a car.', spokenText: 'This is a car.', language: 'en-IN' },
      { imageKey: 'learning-bicycle', prompt: 'What can you say about this?', clue: 'You can ride it.', answer: 'I ride a bicycle.', spokenText: 'I ride a bicycle.', language: 'en-IN' },
      { imageKey: 'learning-dog', prompt: 'What can you say about this animal?', clue: 'It says woof.', answer: 'I see a dog.', spokenText: 'I see a dog.', language: 'en-IN' },
      { imageKey: 'learning-cat', prompt: 'What can you say about this animal?', clue: 'It says meow.', answer: 'I see a cat.', spokenText: 'I see a cat.', language: 'en-IN' },
      { imageKey: 'learning-apple', prompt: 'What can you say about this fruit?', clue: 'It is red and round.', answer: 'I like apples.', spokenText: 'I like apples.', language: 'en-IN' },
      { imageKey: 'learning-pizza', prompt: 'What can you say about this food?', clue: 'It is yummy.', answer: 'I like pizza.', spokenText: 'I like pizza.', language: 'en-IN' },
      { imageKey: 'learning-beach', prompt: 'What can you say before a trip outside?', clue: 'The weather looks nice.', answer: "Let's go outside.", spokenText: "Let's go outside.", language: 'en-IN' },
      { imageKey: 'learning-books', prompt: 'What can you say when you want to read?', clue: 'Choose a story.', answer: 'I like books.', spokenText: 'I like books.', language: 'en-IN' },
    ]),
  },
  poetry: {
    id: 'poetry',
    shortName: '★',
    name: 'Nursery Rhymes',
    description: 'Find the missing word in a rhyme',
    accentColor: 0x8B5FBF,
    accentHex: '#8B5FBF',
    sessionQuestions: 5,
    questions: createQuestionBank('poetry', [
      { imageKey: 'learning-sunrise', prompt: 'Twinkle, twinkle, little ___', clue: 'Twinkle Twinkle Little Star', answer: 'star', spokenText: 'Twinkle, twinkle, little star', language: 'en-IN' },
      { imageKey: 'learning-sunrise', prompt: 'Like a diamond in the ___', clue: 'Twinkle Twinkle Little Star', answer: 'sky', spokenText: 'Like a diamond in the sky', language: 'en-IN' },
      { imageKey: 'learning-boy', prompt: 'Johnny, Johnny, yes ___', clue: 'Johnny Johnny Yes Papa', answer: 'papa', spokenText: 'Johnny, Johnny, yes papa', language: 'en-IN' },
      { imageKey: 'learning-boy', prompt: 'Eating ___? No, papa!', clue: 'Johnny Johnny Yes Papa', answer: 'sugar', spokenText: 'Eating sugar? No, papa!', language: 'en-IN' },
      { imageKey: 'learning-boy', prompt: 'Open your mouth, ha ha ___!', clue: 'Johnny Johnny Yes Papa', answer: 'ha', spokenText: 'Open your mouth, ha ha ha!', language: 'en-IN' },
      { imageKey: 'learning-beach', prompt: 'Rain, rain, go ___', clue: 'Rain Rain Go Away', answer: 'away', spokenText: 'Rain, rain, go away', language: 'en-IN' },
      { imageKey: 'learning-beach', prompt: 'Come again another ___', clue: 'Rain Rain Go Away', answer: 'day', spokenText: 'Come again another day', language: 'en-IN' },
      { imageKey: 'learning-school', prompt: 'Humpty Dumpty sat on a ___', clue: 'Humpty Dumpty', answer: 'wall', spokenText: 'Humpty Dumpty sat on a wall', language: 'en-IN' },
      { imageKey: 'learning-school', prompt: 'Humpty Dumpty had a great ___', clue: 'Humpty Dumpty', answer: 'fall', spokenText: 'Humpty Dumpty had a great fall', language: 'en-IN' },
      { imageKey: 'learning-bicycle', prompt: 'Jack and Jill went up the ___', clue: 'Jack and Jill', answer: 'hill', spokenText: 'Jack and Jill went up the hill', language: 'en-IN' },
      { imageKey: 'learning-bicycle', prompt: 'To fetch a pail of ___', clue: 'Jack and Jill', answer: 'water', spokenText: 'To fetch a pail of water', language: 'en-IN' },
      { imageKey: 'learning-dog', prompt: 'Baa, baa, black ___', clue: 'Baa Baa Black Sheep', answer: 'sheep', spokenText: 'Baa, baa, black sheep', language: 'en-IN' },
      { imageKey: 'learning-dog', prompt: 'Have you any ___?', clue: 'Baa Baa Black Sheep', answer: 'wool', spokenText: 'Have you any wool?', language: 'en-IN' },
      { imageKey: 'learning-cat', prompt: 'Hickory, dickory, ___', clue: 'Hickory Dickory Dock', answer: 'dock', spokenText: 'Hickory, dickory, dock', language: 'en-IN' },
      { imageKey: 'learning-cat', prompt: 'The mouse ran up the ___', clue: 'Hickory Dickory Dock', answer: 'clock', spokenText: 'The mouse ran up the clock', language: 'en-IN' },
      { imageKey: 'learning-woman', prompt: 'Mary had a little ___', clue: 'Mary Had a Little Lamb', answer: 'lamb', spokenText: 'Mary had a little lamb', language: 'en-IN' },
      { imageKey: 'learning-woman', prompt: 'Its fleece was white as ___', clue: 'Mary Had a Little Lamb', answer: 'snow', spokenText: 'Its fleece was white as snow', language: 'en-IN' },
      { imageKey: 'learning-books', prompt: 'One, two, buckle my ___', clue: 'One Two Buckle My Shoe', answer: 'shoe', spokenText: 'One, two, buckle my shoe', language: 'en-IN' },
      { imageKey: 'learning-books', prompt: 'Three, four, knock at the ___', clue: 'One Two Buckle My Shoe', answer: 'door', spokenText: 'Three, four, knock at the door', language: 'en-IN' },
    ]),
  },
}

export function getLearningModule(moduleId: LearningModuleId) {
  return LEARNING_MODULES[moduleId]
}
