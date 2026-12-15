import { GameAction, type ControlProfile } from './InputManager'

const actionButton = (action: GameAction, label: string, description: string) => ({ action, label, description })

export const CONTROL_PROFILES = {
  intro: {
    id: 'intro', direction: 'none', buttons: [],
    keyboardHint: 'Keyboard: Enter to start', gamepadHint: 'Gamepad: A to start',
  },
  map: {
    id: 'map', direction: 'none', buttons: [],
    keyboardHint: 'Keyboard: arrows pick island · Enter go · 2 Play Zone · 3 Learn · 4 Friends',
    gamepadHint: 'Gamepad: D-pad pick island · A go · Y/L1/R1 shortcuts',
  },
  navigation: {
    id: 'navigation', direction: 'none', buttons: [],
    keyboardHint: 'Keyboard: arrows select · Enter OK · Esc back',
    gamepadHint: 'Gamepad: stick/D-pad select · A OK · B back',
  },
  question: {
    id: 'question', direction: 'none', buttons: [],
    keyboardHint: 'Keyboard: arrows select · Enter OK · number keys pick · Esc back',
    gamepadHint: 'Gamepad: D-pad select · A OK · X/Y/L1/R1 pick · B back',
  },
  reward: {
    id: 'reward', direction: 'none', buttons: [],
    keyboardHint: 'Keyboard: Enter continue · Esc map',
    gamepadHint: 'Gamepad: A continue · B map',
  },
  flightStart: {
    id: 'flight-start', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Start'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter start · Esc back', gamepadHint: 'Gamepad: A start · B back',
  },
  flightPlay: {
    id: 'flight-play', direction: 'stick',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Storm'), actionButton(GameAction.BACK, 'B', 'Pause')],
    keyboardHint: 'Keyboard: arrows move · Space/J storm · P pause', gamepadHint: 'Gamepad: left stick move · A storm · B pause',
  },
  flightPaused: {
    id: 'flight-paused', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Continue'), actionButton(GameAction.BACK, 'B', 'Continue')],
    keyboardHint: 'Keyboard: Enter/Esc continue', gamepadHint: 'Gamepad: A/B continue',
  },
  flightResult: {
    id: 'flight-result', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Fly again'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter play again · Esc back', gamepadHint: 'Gamepad: A play again · B back',
  },
  moleStart: {
    id: 'mole-start', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Start'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter start · Esc back', gamepadHint: 'Gamepad: A start · B back',
  },
  molePlay: {
    id: 'mole-play', direction: 'dpad',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Tap'), actionButton(GameAction.BACK, 'B', 'Pause')],
    keyboardHint: 'Keyboard: arrows pick hole · Enter/Space tap · P pause', gamepadHint: 'Gamepad: D-pad select · A tap · B pause',
  },
  molePaused: {
    id: 'mole-paused', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Continue'), actionButton(GameAction.BACK, 'B', 'Continue')],
    keyboardHint: 'Keyboard: Enter/Esc continue', gamepadHint: 'Gamepad: A/B continue',
  },
  moleResult: {
    id: 'mole-result', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Play again'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter play again · Esc back', gamepadHint: 'Gamepad: A play again · B back',
  },
  blocksTutorial: {
    id: 'blocks-tutorial', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Start'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter start · Esc back', gamepadHint: 'Gamepad: A start · B back',
  },
  blocksPlay: {
    id: 'blocks-play', direction: 'dpad',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Turn'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: ←→ move · ↑ turn · ↓ drop · Esc back', gamepadHint: 'Gamepad: D-pad move/drop · A turn · B back',
  },
  blocksResult: {
    id: 'blocks-result', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Play again'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter play again · Esc back', gamepadHint: 'Gamepad: A play again · B back',
  },
  raceTutorial: {
    id: 'race-tutorial', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Start'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter start · Esc back', gamepadHint: 'Gamepad: A start · B back',
  },
  racePlay: {
    id: 'race-play', direction: 'horizontal',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Boost'), actionButton(GameAction.BACK, 'B', 'Pause')],
    keyboardHint: 'Keyboard: ←→ change lane · Enter/Space boost · P pause', gamepadHint: 'Gamepad: left/right lane · A boost · B pause',
  },
  racePaused: {
    id: 'race-paused', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Continue'), actionButton(GameAction.BACK, 'B', 'Continue')],
    keyboardHint: 'Keyboard: Enter/Esc continue', gamepadHint: 'Gamepad: A/B continue',
  },
  raceResult: {
    id: 'race-result', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Race again'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter play again · Esc back', gamepadHint: 'Gamepad: A play again · B back',
  },
  learnDpad: {
    id: 'learn-dpad', direction: 'dpad',
    buttons: [actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: arrows slide · Esc back', gamepadHint: 'Gamepad: D-pad slide · B back',
  },
  wordPlay: {
    id: 'word-play', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Go'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: type letters · Backspace delete · Enter check · Esc back', gamepadHint: 'Tap the letters on screen',
  },
  dashStart: {
    id: 'dash-start', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Start'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter start · Esc back', gamepadHint: 'Gamepad: A start · B back',
  },
  dashPlay: {
    id: 'dash-play', direction: 'horizontal',
    buttons: [actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: ⬅️ ➡️ switch lane · Esc back', gamepadHint: 'Gamepad: D-pad switch lane · B back',
  },
  sortPlay: {
    id: 'sort-play', direction: 'horizontal',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Pick / drop'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: ⬅️ ➡️ choose tube · Enter pick / drop · Esc back', gamepadHint: 'Gamepad: D-pad choose · A pick / drop · B back',
  },
  tracePlay: {
    id: 'trace-play', direction: 'none', buttons: [],
    keyboardHint: 'Drag the star · Keyboard: Enter trace · ⬅️ ➡️ change letter · Esc back', gamepadHint: 'Gamepad: A trace · D-pad change letter · B back',
  },
  shapePlay: {
    id: 'shape-play', direction: 'none', buttons: [],
    keyboardHint: 'Drag shapes · Keyboard: arrows select · Enter pick shape, then hole · Esc back', gamepadHint: 'Gamepad: D-pad select · A pick · B back',
  },
  makerBuild: {
    id: 'maker-build', direction: 'none', buttons: [],
    keyboardHint: 'Keyboard: arrows change · Enter play · Esc back', gamepadHint: 'Gamepad: D-pad change · A play · B back',
  },
  makerPlay: {
    id: 'maker-play', direction: 'none', buttons: [],
    keyboardHint: 'Drag your hero · Keyboard: arrows move · Esc back', gamepadHint: 'Gamepad: stick/D-pad move · B back',
  },
  bandPlay: {
    id: 'band-play', direction: 'none', buttons: [],
    keyboardHint: 'Tap the boxes · Keyboard: arrows move · Enter sound on/off · P play/stop · Esc back', gamepadHint: 'Gamepad: D-pad move · A on/off · B back',
  },
  learnResult: {
    id: 'learn-result', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Play again'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter play again · Esc back', gamepadHint: 'Gamepad: A play again · B back',
  },
  vibePlay: {
    id: 'vibe-play', direction: 'dpad',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Flip'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: arrows move · Enter/Space flip · Esc back', gamepadHint: 'Gamepad: D-pad move · A flip · B back',
  },
  vibeResult: {
    id: 'vibe-result', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Play again'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter play again · Esc back', gamepadHint: 'Gamepad: A play again · B back',
  },
  beatStart: {
    id: 'beat-start', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Start'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter start · Esc back', gamepadHint: 'Gamepad: A start · B back',
  },
  beatPlay: {
    id: 'beat-play', direction: 'dpad',
    buttons: [actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: ◀ ▼ ▲ ▶ pop bubbles in each lane · Esc back', gamepadHint: 'Gamepad: D-pad pops lanes · B back',
  },
  beatResult: {
    id: 'beat-result', direction: 'none',
    buttons: [actionButton(GameAction.CONFIRM, 'A', 'Play again'), actionButton(GameAction.BACK, 'B', 'Back')],
    keyboardHint: 'Keyboard: Enter play again · Esc back', gamepadHint: 'Gamepad: A play again · B back',
  },
} as const satisfies Record<string, ControlProfile>