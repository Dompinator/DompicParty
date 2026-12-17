export type BlockCategory =
  | 'events'
  | 'flow'
  | 'ui'
  | 'data'
  | 'audio'
  | 'scoring';

export type BlockType =
  // Events
  | 'on_section_start'
  | 'on_button_click'
  | 'on_input_submit'
  | 'on_player_pick'
  | 'on_timer_end'
  // Flow & Sections
  | 'go_to_section'
  | 'set_timer'
  | 'next_turn'
  | 'repeat_times'
  | 'if_compare'
  // UI & Stage
  | 'set_title'
  | 'set_prompt'
  | 'show_button'
  | 'show_input'
  | 'show_player_picker'
  | 'show_meter'
  | 'add_log'
  // Data & Variables
  | 'set_var'
  | 'change_var'
  | 'random_var'
  | 'add_player_score'
  | 'set_player_guess'
  | 'pick_random_player'
  // Audio
  | 'play_tone'
  | 'play_random_note'
  | 'play_fx'
  // Scoring
  | 'finish_ranked_high'
  | 'finish_ranked_closest'
  | 'finish_winner_trigger'
  | 'finish_winner_var';

export interface ScriptBlock {
  id: string;
  type: BlockType;
  params: Record<string, string | number>;
  children?: ScriptBlock[];
}

export interface GameSection {
  id: string;
  name: string;
  blocks: ScriptBlock[];
}

export interface CustomGameDefinition {
  id: string;
  name: string;
  category: string;
  description: string;
  minPlayers: number;
  maxPlayers: number;
  hasPoints: boolean;
  roundsToWin?: number;
  editorMode: 'blocks' | 'code';
  sections: GameSection[];
  code: string;
  createdBy: string;
  createdAt: number;
}

export interface CustomGameUIElement {
  kind: 'button' | 'input' | 'player_picker' | 'meter';
  id: string;
  label: string;
  placeholder?: string;
  varName?: string;
  maxVal?: number;
}

export interface CustomGameRuntimeState {
  currentSectionId: string;
  title: string;
  prompt: string;
  elements: CustomGameUIElement[];
  vars: Record<string, string | number>;
  playerScores: Record<string, number>;
  playerGuesses: Record<string, string | number>;
  turnIndex: number;
  turnOrder: string[];
  timerRemaining: number | null;
  logs: string[];
  audioQueue: Array<{ kind: 'tone' | 'fx'; value: string | number; duration?: number }>;
  finished: boolean;
  winnerHeadline: string | null;
  awards: Array<{
    playerId: string;
    playerName: string;
    placement: number;
    pointsAwarded: number;
    winAwarded: number;
    detail?: string;
  }>;
}

export interface BlockPaletteSpec {
  type: BlockType;
  category: BlockCategory;
  label: string;
  hasChildren?: boolean;
  fields: Array<{
    key: string;
    label: string;
    kind: 'text' | 'number' | 'select' | 'section';
    defaultValue: string | number;
    options?: string[];
  }>;
}

export const BLOCK_CATEGORY_META: Record<
  BlockCategory,
  { label: string; color: string; bg: string; border: string }
> = {
  events: {
    label: 'Events',
    color: '#fbbf24',
    bg: 'rgba(245, 158, 11, 0.14)',
    border: 'rgba(245, 158, 11, 0.45)',
  },
  flow: {
    label: 'Sections & Flow',
    color: '#ff65ad',
    bg: 'rgba(255, 101, 173, 0.14)',
    border: 'rgba(255, 101, 173, 0.45)',
  },
  ui: {
    label: 'Stage & UI',
    color: '#a77aff',
    bg: 'rgba(167, 122, 255, 0.14)',
    border: 'rgba(167, 122, 255, 0.45)',
  },
  data: {
    label: 'Data & Variables',
    color: '#38bdf8',
    bg: 'rgba(56, 189, 248, 0.14)',
    border: 'rgba(56, 189, 248, 0.45)',
  },
  audio: {
    label: 'Sound FX',
    color: '#34d399',
    bg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(52, 211, 153, 0.45)',
  },
  scoring: {
    label: 'Lobby Scoring',
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.14)',
    border: 'rgba(251, 146, 60, 0.45)',
  },
};

export const BLOCK_PALETTE: BlockPaletteSpec[] = [
  // Events
  {
    type: 'on_section_start',
    category: 'events',
    label: 'When section starts',
    fields: [],
  },
  {
    type: 'on_button_click',
    category: 'events',
    label: 'When player clicks button',
    fields: [{ key: 'buttonLabel', label: 'Button', kind: 'text', defaultValue: 'Tap!' }],
  },
  {
    type: 'on_input_submit',
    category: 'events',
    label: 'When player submits input',
    fields: [],
  },
  {
    type: 'on_player_pick',
    category: 'events',
    label: 'When player picks a player',
    fields: [],
  },
  {
    type: 'on_timer_end',
    category: 'events',
    label: 'When timer reaches 0',
    fields: [],
  },

  // Flow
  {
    type: 'go_to_section',
    category: 'flow',
    label: 'Go to section',
    fields: [{ key: 'sectionId', label: 'Section', kind: 'section', defaultValue: '' }],
  },
  {
    type: 'set_timer',
    category: 'flow',
    label: 'Start timer',
    fields: [{ key: 'seconds', label: 'Seconds', kind: 'number', defaultValue: 10 }],
  },
  {
    type: 'next_turn',
    category: 'flow',
    label: 'Advance to next player turn',
    fields: [],
  },
  {
    type: 'repeat_times',
    category: 'flow',
    label: 'Repeat times',
    hasChildren: true,
    fields: [{ key: 'count', label: 'Times', kind: 'number', defaultValue: 3 }],
  },
  {
    type: 'if_compare',
    category: 'flow',
    label: 'If variable compares',
    hasChildren: true,
    fields: [
      { key: 'varName', label: 'Var', kind: 'text', defaultValue: 'roundClicks' },
      { key: 'op', label: 'Op', kind: 'select', defaultValue: '>=', options: ['==', '!=', '>', '>=', '<', '<='] },
      { key: 'value', label: 'Value', kind: 'text', defaultValue: '10' },
    ],
  },

  // UI
  {
    type: 'set_title',
    category: 'ui',
    label: 'Set stage title',
    fields: [{ key: 'text', label: 'Title', kind: 'text', defaultValue: 'Speed Clicker!' }],
  },
  {
    type: 'set_prompt',
    category: 'ui',
    label: 'Set prompt text',
    fields: [{ key: 'text', label: 'Prompt', kind: 'text', defaultValue: 'First to 10 taps wins!' }],
  },
  {
    type: 'show_button',
    category: 'ui',
    label: 'Show action button',
    fields: [{ key: 'label', label: 'Label', kind: 'text', defaultValue: 'Tap!' }],
  },
  {
    type: 'show_input',
    category: 'ui',
    label: 'Show input box',
    fields: [
      { key: 'placeholder', label: 'Placeholder', kind: 'text', defaultValue: 'Enter guess...' },
      { key: 'buttonLabel', label: 'Submit label', kind: 'text', defaultValue: 'Submit' },
    ],
  },
  {
    type: 'show_player_picker',
    category: 'ui',
    label: 'Show player vote/pick grid',
    fields: [{ key: 'label', label: 'Heading', kind: 'text', defaultValue: 'Choose a player' }],
  },
  {
    type: 'show_meter',
    category: 'ui',
    label: 'Show progress meter',
    fields: [
      { key: 'label', label: 'Label', kind: 'text', defaultValue: 'Goal Progress' },
      { key: 'varName', label: 'Variable', kind: 'text', defaultValue: 'roundClicks' },
      { key: 'maxVal', label: 'Max', kind: 'number', defaultValue: 10 },
    ],
  },
  {
    type: 'add_log',
    category: 'ui',
    label: 'Add live feed message',
    fields: [{ key: 'text', label: 'Message', kind: 'text', defaultValue: '{player} made a move!' }],
  },

  // Data
  {
    type: 'set_var',
    category: 'data',
    label: 'Set variable',
    fields: [
      { key: 'varName', label: 'Name', kind: 'text', defaultValue: 'targetNumber' },
      { key: 'value', label: 'Value', kind: 'text', defaultValue: '0' },
    ],
  },
  {
    type: 'change_var',
    category: 'data',
    label: 'Change variable by',
    fields: [
      { key: 'varName', label: 'Name', kind: 'text', defaultValue: 'roundClicks' },
      { key: 'delta', label: 'Amount', kind: 'number', defaultValue: 1 },
    ],
  },
  {
    type: 'random_var',
    category: 'data',
    label: 'Set variable to random number',
    fields: [
      { key: 'varName', label: 'Name', kind: 'text', defaultValue: 'secretNum' },
      { key: 'min', label: 'Min', kind: 'number', defaultValue: 1 },
      { key: 'max', label: 'Max', kind: 'number', defaultValue: 100 },
    ],
  },
  {
    type: 'add_player_score',
    category: 'data',
    label: 'Add to player score',
    fields: [{ key: 'amount', label: 'Points', kind: 'number', defaultValue: 1 }],
  },
  {
    type: 'set_player_guess',
    category: 'data',
    label: 'Save player input as their guess',
    fields: [],
  },
  {
    type: 'pick_random_player',
    category: 'data',
    label: 'Pick random player into variable',
    fields: [{ key: 'varName', label: 'Var', kind: 'text', defaultValue: 'chosenPlayer' }],
  },

  // Audio
  {
    type: 'play_tone',
    category: 'audio',
    label: 'Play tone (Hz)',
    fields: [
      { key: 'hz', label: 'Hz', kind: 'number', defaultValue: 440 },
      { key: 'seconds', label: 'Sec', kind: 'number', defaultValue: 0.4 },
    ],
  },
  {
    type: 'play_random_note',
    category: 'audio',
    label: 'Play random musical tone',
    fields: [],
  },
  {
    type: 'play_fx',
    category: 'audio',
    label: 'Play sound effect',
    fields: [{ key: 'fx', label: 'Effect', kind: 'select', defaultValue: 'move', options: ['move', 'win', 'collapse'] }],
  },

  // Scoring
  {
    type: 'finish_ranked_high',
    category: 'scoring',
    label: 'End round: Highest player score wins (5/3/1 + 1 Win)',
    fields: [],
  },
  {
    type: 'finish_ranked_closest',
    category: 'scoring',
    label: 'End round: Closest guess to variable wins (5/3/1 + 1 Win)',
    fields: [{ key: 'varName', label: 'Target Var', kind: 'text', defaultValue: 'secretNum' }],
  },
  {
    type: 'finish_winner_trigger',
    category: 'scoring',
    label: 'End round: Triggering player wins (+1 Win)',
    fields: [],
  },
  {
    type: 'finish_winner_var',
    category: 'scoring',
    label: 'End round: Player in variable wins (+1 Win)',
    fields: [{ key: 'varName', label: 'Player Var', kind: 'text', defaultValue: 'pickedPlayerId' }],
  },
];

export function getPaletteSpec(type: BlockType): BlockPaletteSpec {
  return BLOCK_PALETTE.find((b) => b.type === type) || BLOCK_PALETTE[0];
}
