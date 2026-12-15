export type GameModule = 'math' | 'comparison' | 'pinyin'

export type GameActivity =
  | 'count'
  | 'addition'
  | 'subtraction'
  | 'mixed'
  | 'more'
  | 'less'
  | 'order'
  | 'listen'
  | 'picture'

export interface GameNode {
  id: string
  order: number
  title: string
  subtitle: string
  level: number
  activity: GameActivity
  questionsRequired: number
  starReward: number
  fragmentReward: number
}

export interface WorldDefinition {
  id: GameModule
  sceneKey: 'MathGardenScene' | 'ForestCompareScene' | 'SoundHarborScene'
  name: string
  shortName: string
  description: string
  companionName: string
  companionUnlockFragments: number
  primaryColor: number
  accentColor: number
  nodes: GameNode[]
}

export const WORLD_ORDER: GameModule[] = ['math', 'comparison', 'pinyin']

export const WORLDS: Record<GameModule, WorldDefinition> = {
  math: {
    id: 'math',
    sceneKey: 'MathGardenScene',
    name: 'Mango Garden',
    shortName: '123',
    description: 'Count and help the garden collect shiny mangoes',
    companionName: 'Chintu the Bunny',
    companionUnlockFragments: 4,
    primaryColor: 0x36a968,
    accentColor: 0xe8f8b6,
    nodes: [
      { id: 'math-1', order: 1, title: 'Count the Mangoes', subtitle: 'How many are there?', level: 1, activity: 'count', questionsRequired: 6, starReward: 3, fragmentReward: 1 },
      { id: 'math-2', order: 2, title: 'Adding Marigolds', subtitle: 'Put two bunches together', level: 1, activity: 'addition', questionsRequired: 7, starReward: 4, fragmentReward: 1 },
      { id: 'math-3', order: 3, title: 'Cookie Take-Away', subtitle: 'How many are left?', level: 2, activity: 'subtraction', questionsRequired: 8, starReward: 5, fragmentReward: 1 },
      { id: 'math-4', order: 4, title: 'Garden Path Sums', subtitle: 'Add and take away together', level: 3, activity: 'mixed', questionsRequired: 9, starReward: 6, fragmentReward: 1 },
      { id: 'math-5', order: 5, title: 'Garden Guardian', subtitle: 'Finish the garden challenge', level: 4, activity: 'mixed', questionsRequired: 10, starReward: 8, fragmentReward: 2 },
    ],
  },
  comparison: {
    id: 'comparison',
    sceneKey: 'ForestCompareScene',
    name: 'Banyan Forest',
    shortName: '<>',
    description: 'Help the forest friends find more food',
    companionName: 'Gappu the Croc',
    companionUnlockFragments: 4,
    primaryColor: 0x3f8de3,
    accentColor: 0xcfeeff,
    nodes: [
      { id: 'comparison-1', order: 1, title: 'Which Is More?', subtitle: 'Pick the side with more', level: 1, activity: 'more', questionsRequired: 6, starReward: 3, fragmentReward: 1 },
      { id: 'comparison-2', order: 2, title: 'Which Is Less?', subtitle: 'Find the side with less', level: 2, activity: 'less', questionsRequired: 7, starReward: 4, fragmentReward: 1 },
      { id: 'comparison-3', order: 3, title: 'Forest Line-Up', subtitle: 'Smallest to biggest', level: 3, activity: 'order', questionsRequired: 8, starReward: 5, fragmentReward: 1 },
      { id: 'comparison-4', order: 4, title: 'River Banks', subtitle: 'Spot more and less quickly', level: 4, activity: 'more', questionsRequired: 9, starReward: 6, fragmentReward: 1 },
      { id: 'comparison-5', order: 5, title: 'Forest Guardian', subtitle: 'Finish the forest challenge', level: 5, activity: 'order', questionsRequired: 10, starReward: 8, fragmentReward: 2 },
    ],
  },
  pinyin: {
    id: 'pinyin',
    sceneKey: 'SoundHarborScene',
    name: 'Monsoon Harbor',
    shortName: 'ABC',
    description: 'Listen and find the letters hiding in the rain clouds',
    companionName: 'Mithu the Parrot',
    companionUnlockFragments: 4,
    primaryColor: 0xd7567f,
    accentColor: 0xffd8e3,
    nodes: [
      { id: 'pinyin-1', order: 1, title: 'Vowel Clouds', subtitle: 'Find A, E, I, O, U', level: 1, activity: 'listen', questionsRequired: 6, starReward: 3, fragmentReward: 1 },
      { id: 'pinyin-2', order: 2, title: 'Letter Chimes', subtitle: 'Listen and find the letter', level: 2, activity: 'listen', questionsRequired: 7, starReward: 4, fragmentReward: 1 },
      { id: 'pinyin-3', order: 3, title: 'Picture Post Office', subtitle: 'Match pictures to letters', level: 3, activity: 'picture', questionsRequired: 8, starReward: 5, fragmentReward: 1 },
      { id: 'pinyin-4', order: 4, title: 'Cloud Echo', subtitle: 'Listen, then find it', level: 5, activity: 'listen', questionsRequired: 9, starReward: 6, fragmentReward: 1 },
      { id: 'pinyin-5', order: 5, title: 'Harbor Guardian', subtitle: 'Finish the harbor challenge', level: 7, activity: 'picture', questionsRequired: 10, starReward: 8, fragmentReward: 2 },
    ],
  },
}

export function getWorld(module: GameModule) {
  return WORLDS[module]
}

export function getNode(module: GameModule, nodeId: string) {
  return getWorld(module).nodes.find((node) => node.id === nodeId)
}

export function getNextNode(module: GameModule, nodeId: string) {
  const node = getNode(module, nodeId)
  return node ? getWorld(module).nodes.find((candidate) => candidate.order === node.order + 1) : undefined
}

export function getNextPlayableNode(module: GameModule, completedNodeIds: string[]) {
  return getWorld(module).nodes.find((node) => !completedNodeIds.includes(node.id))
    ?? getWorld(module).nodes.slice(-1)[0]
}