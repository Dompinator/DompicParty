import type {
  CustomGameDefinition,
  CustomGameRuntimeState,
  GameSection,
  ScriptBlock,
} from './customGameTypes.ts';
import type { Player } from './types.ts';

function interpolate(text: string, vars: Record<string, string | number>, actorName: string, inputVal: string): string {
  return String(text || '')
    .replace(/\{player\}/g, actorName)
    .replace(/\{input\}/g, inputVal)
    .replace(/\{([a-zA-Z0-9_]+)\}/g, (_, key) => {
      if (key in vars) return String(vars[key]);
      return `{${key}}`;
    });
}

function splitEventStacks(section: GameSection): Array<{ event: ScriptBlock | null; body: ScriptBlock[] }> {
  const stacks: Array<{ event: ScriptBlock | null; body: ScriptBlock[] }> = [];
  let current: { event: ScriptBlock | null; body: ScriptBlock[] } | null = null;

  for (const block of section.blocks) {
    const isEvent = block.type.startsWith('on_');
    if (isEvent) {
      if (current) stacks.push(current);
      current = { event: block, body: [] };
    } else {
      if (!current) {
        current = { event: null, body: [] };
      }
      current.body.push(block);
    }
  }
  if (current) stacks.push(current);
  return stacks;
}

function compareValues(a: string | number, op: string, b: string | number): boolean {
  const numA = Number(a);
  const numB = Number(b);
  const bothNumeric = !Number.isNaN(numA) && !Number.isNaN(numB) && String(a).trim() !== '' && String(b).trim() !== '';
  const left = bothNumeric ? numA : String(a);
  const right = bothNumeric ? numB : String(b);

  switch (op) {
    case '==':
      return left === right;
    case '!=':
      return left !== right;
    case '>':
      return left > right;
    case '>=':
      return left >= right;
    case '<':
      return left < right;
    case '<=':
      return left <= right;
    default:
      return false;
  }
}

export function createInitialCustomRuntime(
  def: CustomGameDefinition,
  players: Player[],
): CustomGameRuntimeState {
  const firstSection = def.sections[0]?.id || 'sec-1';
  const playerScores: Record<string, number> = {};
  for (const p of players) {
    playerScores[p.id] = 0;
  }

  const state: CustomGameRuntimeState = {
    currentSectionId: firstSection,
    title: def.name,
    prompt: def.description || 'Get ready to play!',
    elements: [],
    vars: {},
    playerScores,
    playerGuesses: {},
    turnIndex: 0,
    turnOrder: players.map((p) => p.id),
    timerRemaining: null,
    logs: [],
    audioQueue: [],
    finished: false,
    winnerHeadline: null,
    awards: [],
  };

  runSectionStart(def, state, players);
  return state;
}

function executeBlockList(
  blocks: ScriptBlock[],
  def: CustomGameDefinition,
  state: CustomGameRuntimeState,
  players: Player[],
  ctx: { actorId: string; actorName: string; inputVal: string; pickedPlayerId: string },
  depth = 0,
) {
  if (depth > 8 || state.finished) return;

  for (const block of blocks) {
    if (state.finished) return;
    const p = block.params || {};

    switch (block.type) {
      case 'set_title': {
        state.title = interpolate(String(p.text ?? ''), state.vars, ctx.actorName, ctx.inputVal);
        break;
      }
      case 'set_prompt': {
        state.prompt = interpolate(String(p.text ?? ''), state.vars, ctx.actorName, ctx.inputVal);
        break;
      }
      case 'show_button': {
        const label = String(p.label ?? 'Tap!');
        if (!state.elements.some((e) => e.kind === 'button' && e.label === label)) {
          state.elements.push({ kind: 'button', id: block.id, label });
        }
        break;
      }
      case 'show_input': {
        if (!state.elements.some((e) => e.kind === 'input')) {
          state.elements.push({
            kind: 'input',
            id: block.id,
            label: String(p.buttonLabel ?? 'Submit'),
            placeholder: String(p.placeholder ?? 'Enter answer...'),
          });
        }
        break;
      }
      case 'show_player_picker': {
        if (!state.elements.some((e) => e.kind === 'player_picker')) {
          state.elements.push({
            kind: 'player_picker',
            id: block.id,
            label: String(p.label ?? 'Choose a player'),
          });
        }
        break;
      }
      case 'show_meter': {
        state.elements.push({
          kind: 'meter',
          id: block.id,
          label: String(p.label ?? 'Progress'),
          varName: String(p.varName ?? 'roundClicks'),
          maxVal: Math.max(1, Number(p.maxVal ?? 10)),
        });
        break;
      }
      case 'add_log': {
        const msg = interpolate(String(p.text ?? ''), state.vars, ctx.actorName, ctx.inputVal);
        if (msg) {
          state.logs = [msg, ...state.logs].slice(0, 12);
        }
        break;
      }
      case 'set_var': {
        const key = String(p.varName ?? 'score').trim();
        const raw = String(p.value ?? '0');
        const num = Number(raw);
        state.vars[key] = !Number.isNaN(num) && raw.trim() !== '' ? num : raw;
        break;
      }
      case 'change_var': {
        const key = String(p.varName ?? 'roundClicks').trim();
        const delta = Number(p.delta ?? 1);
        const cur = Number(state.vars[key] ?? 0);
        state.vars[key] = (Number.isNaN(cur) ? 0 : cur) + (Number.isNaN(delta) ? 0 : delta);
        break;
      }
      case 'random_var': {
        const key = String(p.varName ?? 'secretNum').trim();
        const min = Math.floor(Number(p.min ?? 1));
        const max = Math.floor(Number(p.max ?? 100));
        const low = Math.min(min, max);
        const high = Math.max(min, max);
        state.vars[key] = low + Math.floor(Math.random() * (high - low + 1));
        break;
      }
      case 'add_player_score': {
        const amt = Number(p.amount ?? 1);
        if (ctx.actorId) {
          state.playerScores[ctx.actorId] =
            (state.playerScores[ctx.actorId] || 0) + (Number.isNaN(amt) ? 0 : amt);
        }
        break;
      }
      case 'set_player_guess': {
        if (ctx.actorId) {
          const num = Number(ctx.inputVal);
          state.playerGuesses[ctx.actorId] =
            !Number.isNaN(num) && ctx.inputVal.trim() !== '' ? num : ctx.inputVal;
        }
        break;
      }
      case 'pick_random_player': {
        const key = String(p.varName ?? 'chosenPlayer').trim();
        if (players.length > 0) {
          const picked = players[Math.floor(Math.random() * players.length)];
          state.vars[key] = picked.id;
          state.vars[`${key}Name`] = picked.name;
        }
        break;
      }
      case 'set_timer': {
        const sec = Math.max(1, Math.min(180, Math.round(Number(p.seconds ?? 10))));
        state.timerRemaining = sec;
        break;
      }
      case 'next_turn': {
        if (state.turnOrder.length > 0) {
          state.turnIndex = (state.turnIndex + 1) % state.turnOrder.length;
        }
        break;
      }
      case 'go_to_section': {
        const targetId = String(p.sectionId ?? '');
        const exists = def.sections.some((s) => s.id === targetId);
        if (exists && targetId !== state.currentSectionId) {
          state.currentSectionId = targetId;
          state.elements = [];
          state.timerRemaining = null;
          runSectionStart(def, state, players, depth + 1);
          return;
        }
        break;
      }
      case 'repeat_times': {
        const times = Math.max(1, Math.min(25, Math.floor(Number(p.count ?? 1))));
        for (let i = 0; i < times; i += 1) {
          executeBlockList(block.children || [], def, state, players, ctx, depth + 1);
          if (state.finished) break;
        }
        break;
      }
      case 'if_compare': {
        const key = String(p.varName ?? '');
        const op = String(p.op ?? '==');
        const target = String(p.value ?? '');
        const currentVal =
          key === 'playerScore'
            ? state.playerScores[ctx.actorId] ?? 0
            : key === 'guessCount'
            ? Object.keys(state.playerGuesses).length
            : state.vars[key] ?? 0;
        if (compareValues(currentVal, op, target)) {
          executeBlockList(block.children || [], def, state, players, ctx, depth + 1);
        }
        break;
      }
      case 'play_tone': {
        const hz = Math.max(60, Math.min(3000, Number(p.hz ?? 440)));
        const sec = Math.max(0.1, Math.min(3, Number(p.seconds ?? 0.4)));
        state.audioQueue.push({ kind: 'tone', value: hz, duration: sec });
        break;
      }
      case 'play_random_note': {
        const notes = [261.6, 293.7, 329.6, 349.2, 392.0, 440.0, 493.9, 523.3];
        const pick = notes[Math.floor(Math.random() * notes.length)];
        state.audioQueue.push({ kind: 'tone', value: pick, duration: 0.55 });
        break;
      }
      case 'play_fx': {
        state.audioQueue.push({ kind: 'fx', value: String(p.fx ?? 'move') });
        break;
      }
      case 'finish_ranked_high': {
        finalizeRankedHigh(def, state, players);
        return;
      }
      case 'finish_ranked_closest': {
        const key = String(p.varName ?? 'secretNum').trim();
        const target = Number(state.vars[key] ?? 0);
        finalizeRankedClosest(def, state, players, target);
        return;
      }
      case 'finish_winner_trigger': {
        finalizeSingleWinner(state, players, ctx.actorId);
        return;
      }
      case 'finish_winner_var': {
        const key = String(p.varName ?? 'pickedPlayerId').trim();
        const targetId = String(state.vars[key] ?? ctx.pickedPlayerId ?? ctx.actorId);
        finalizeSingleWinner(state, players, targetId);
        return;
      }
    }
  }
}

function finalizeRankedHigh(
  def: CustomGameDefinition,
  state: CustomGameRuntimeState,
  players: Player[],
) {
  const sorted = [...players].sort(
    (a, b) => (state.playerScores[b.id] || 0) - (state.playerScores[a.id] || 0),
  );
  const pts = [5, 3, 1];
  let rank = 1;
  state.awards = sorted.map((pl, idx) => {
    const score = state.playerScores[pl.id] || 0;
    if (idx > 0 && score !== (state.playerScores[sorted[idx - 1].id] || 0)) {
      rank = idx + 1;
    }
    return {
      playerId: pl.id,
      playerName: pl.name,
      placement: rank,
      pointsAwarded: def.hasPoints && rank <= 3 ? pts[rank - 1] : 0,
      winAwarded: rank === 1 ? 1 : 0,
      detail: `Score: ${score}`,
    };
  });
  const top = state.awards.filter((a) => a.winAwarded > 0);
  state.finished = true;
  state.winnerHeadline =
    top.length > 1
      ? `Tie! ${top.map((t) => t.playerName).join(' & ')} win!`
      : `${top[0]?.playerName || 'Winner'} wins!`;
  state.audioQueue.push({ kind: 'fx', value: 'win' });
}

function finalizeRankedClosest(
  def: CustomGameDefinition,
  state: CustomGameRuntimeState,
  players: Player[],
  target: number,
) {
  const entries = players.map((pl) => {
    const raw = state.playerGuesses[pl.id];
    const num = Number(raw);
    const hasGuess = raw !== undefined && !Number.isNaN(num);
    const diff = hasGuess ? Math.abs(num - target) : Number.MAX_SAFE_INTEGER;
    return { pl, hasGuess, num, diff };
  });
  entries.sort((a, b) => a.diff - b.diff);
  const pts = [5, 3, 1];
  let rank = 1;
  state.awards = entries.map((e, idx) => {
    if (idx > 0 && e.diff !== entries[idx - 1].diff) {
      rank = idx + 1;
    }
    return {
      playerId: e.pl.id,
      playerName: e.pl.name,
      placement: rank,
      pointsAwarded: def.hasPoints && rank <= 3 ? pts[rank - 1] : 0,
      winAwarded: rank === 1 ? 1 : 0,
      detail: e.hasGuess ? `Guess: ${e.num} (${e.diff} off target ${target})` : 'No guess',
    };
  });
  const top = state.awards.filter((a) => a.winAwarded > 0);
  state.finished = true;
  state.winnerHeadline =
    top.length > 1
      ? `Tie! ${top.map((t) => t.playerName).join(' & ')} win!`
      : `${top[0]?.playerName || 'Winner'} was closest to ${target}!`;
  state.audioQueue.push({ kind: 'fx', value: 'win' });
}

function finalizeSingleWinner(
  state: CustomGameRuntimeState,
  players: Player[],
  winnerId: string,
) {
  const winner = players.find((p) => p.id === winnerId) || players[0];
  state.awards = winner
    ? [
        {
          playerId: winner.id,
          playerName: winner.name,
          placement: 1,
          pointsAwarded: 0,
          winAwarded: 1,
          detail: 'Round winner',
        },
      ]
    : [];
  state.finished = true;
  state.winnerHeadline = `${winner?.name || 'Winner'} wins!`;
  state.audioQueue.push({ kind: 'fx', value: 'win' });
}

export function runSectionStart(
  def: CustomGameDefinition,
  state: CustomGameRuntimeState,
  players: Player[],
  depth = 0,
) {
  const section = def.sections.find((s) => s.id === state.currentSectionId);
  if (!section) return;
  const stacks = splitEventStacks(section);
  for (const stack of stacks) {
    if (!stack.event || stack.event.type === 'on_section_start') {
      executeBlockList(
        stack.body,
        def,
        state,
        players,
        { actorId: '', actorName: 'Lobby', inputVal: '', pickedPlayerId: '' },
        depth,
      );
    }
  }
}

export function dispatchCustomBlockEvent(
  def: CustomGameDefinition,
  state: CustomGameRuntimeState,
  players: Player[],
  event:
    | { kind: 'button'; playerId: string; buttonLabel: string }
    | { kind: 'input'; playerId: string; value: string }
    | { kind: 'player_pick'; playerId: string; targetPlayerId: string }
    | { kind: 'timer_tick' },
) {
  if (state.finished) return;
  state.audioQueue = [];

  if (event.kind === 'timer_tick') {
    if (state.timerRemaining === null || state.timerRemaining <= 0) return;
    state.timerRemaining -= 1;
    if (state.timerRemaining === 0) {
      const section = def.sections.find((s) => s.id === state.currentSectionId);
      if (!section) return;
      for (const stack of splitEventStacks(section)) {
        if (stack.event?.type === 'on_timer_end') {
          executeBlockList(stack.body, def, state, players, {
            actorId: '',
            actorName: 'Timer',
            inputVal: '',
            pickedPlayerId: '',
          });
        }
      }
    }
    return;
  }

  const actor = players.find((p) => p.id === event.playerId);
  const actorName = actor?.name || 'Player';
  const section = def.sections.find((s) => s.id === state.currentSectionId);
  if (!section) return;

  for (const stack of splitEventStacks(section)) {
    if (!stack.event) continue;

    if (
      event.kind === 'button' &&
      stack.event.type === 'on_button_click' &&
      String(stack.event.params?.buttonLabel || 'Tap!') === event.buttonLabel
    ) {
      executeBlockList(stack.body, def, state, players, {
        actorId: event.playerId,
        actorName,
        inputVal: '',
        pickedPlayerId: '',
      });
    } else if (event.kind === 'input' && stack.event.type === 'on_input_submit') {
      executeBlockList(stack.body, def, state, players, {
        actorId: event.playerId,
        actorName,
        inputVal: event.value,
        pickedPlayerId: '',
      });
    } else if (event.kind === 'player_pick' && stack.event.type === 'on_player_pick') {
      state.vars.pickedPlayerId = event.targetPlayerId;
      const targetPl = players.find((p) => p.id === event.targetPlayerId);
      if (targetPl) state.vars.pickedPlayerName = targetPl.name;
      executeBlockList(stack.body, def, state, players, {
        actorId: event.playerId,
        actorName,
        inputVal: '',
        pickedPlayerId: event.targetPlayerId,
      });
    }
  }
}

export function compileBlocksToJs(def: CustomGameDefinition): string {
  const lines: string[] = [
    `// Compiled from "${def.name}" Block Codes`,
    `export default {`,
    `  name: ${JSON.stringify(def.name)},`,
    `  onStart(api) {`,
    `    api.setTitle(${JSON.stringify(def.name)});`,
    `    api.setPrompt(${JSON.stringify(def.description || 'Have fun!')});`,
    `  },`,
    `  onAction(api, action) {`,
    `    // Section triggers (${def.sections.length} section(s)):`,
  ];

  for (const sec of def.sections) {
    lines.push(`    // Section "${sec.name}": ${sec.blocks.length} blocks`);
    for (const b of sec.blocks) {
      lines.push(`    //   - ${b.type}(${JSON.stringify(b.params)})`);
    }
  }

  lines.push(
    `    if (action.type === 'button') {`,
    `      api.addScore(action.playerId, 1);`,
    `      if (api.getScore(action.playerId) >= 10) {`,
    `        api.finishRankedHigh();`,
    `      }`,
    `    }`,
    `  }`,
    `};`,
  );

  return lines.join('\n');
}

export function createStarterBlockGame(authorName = 'Creator'): CustomGameDefinition {
  return {
    id: `custom-${Math.random().toString(36).slice(2, 9)}`,
    name: 'Speed Tap Duel',
    category: 'Custom',
    description: 'First player to tap 10 times wins +1 Win and 5/3/1 points!',
    minPlayers: 2,
    maxPlayers: 20,
    hasPoints: true,
    roundsToWin: 1,
    editorMode: 'blocks',
    createdBy: authorName,
    createdAt: Date.now(),
    sections: [
      {
        id: 'sec-intro',
        name: '1. Ready Up',
        blocks: [
          { id: 'b1', type: 'on_section_start', params: {} },
          { id: 'b2', type: 'set_title', params: { text: 'Speed Tap Duel' } },
          { id: 'b3', type: 'set_prompt', params: { text: 'Tap Start Match when everyone is ready!' } },
          { id: 'b4', type: 'show_button', params: { label: 'Start Match' } },
          { id: 'b5', type: 'on_button_click', params: { buttonLabel: 'Start Match' } },
          { id: 'b6', type: 'play_fx', params: { fx: 'move' } },
          { id: 'b7', type: 'go_to_section', params: { sectionId: 'sec-play' } },
        ],
      },
      {
        id: 'sec-play',
        name: '2. Tap Battle',
        blocks: [
          { id: 'b8', type: 'on_section_start', params: {} },
          { id: 'b9', type: 'set_var', params: { varName: 'roundClicks', value: '0' } },
          { id: 'b10', type: 'set_prompt', params: { text: 'Race to 10 taps! Tap as fast as you can!' } },
          { id: 'b11', type: 'show_button', params: { label: 'TAP!' } },
          { id: 'b12', type: 'show_meter', params: { label: 'Total Lobby Taps', varName: 'roundClicks', maxVal: 20 } },
          { id: 'b13', type: 'set_timer', params: { seconds: 15 } },
          { id: 'b14', type: 'on_button_click', params: { buttonLabel: 'TAP!' } },
          { id: 'b15', type: 'add_player_score', params: { amount: 1 } },
          { id: 'b16', type: 'change_var', params: { varName: 'roundClicks', delta: 1 } },
          { id: 'b17', type: 'play_tone', params: { hz: 560, seconds: 0.12 } },
          { id: 'b18', type: 'add_log', params: { text: '{player} tapped!' } },
          {
            id: 'b19',
            type: 'if_compare',
            params: { varName: 'playerScore', op: '>=', value: '10' },
            children: [{ id: 'b20', type: 'finish_ranked_high', params: {} }],
          },
          { id: 'b21', type: 'on_timer_end', params: {} },
          { id: 'b22', type: 'finish_ranked_high', params: {} },
        ],
      },
    ],
    code: `// Write custom DompicPARTY game code using the Sandbox API!
export default {
  onStart(api) {
    api.setTitle("Custom Code Arena");
    api.setPrompt("Tap the button to score points. First to 10 wins!");
    api.showButton("Score +1");
  },
  onAction(api, action) {
    if (action.type === "button") {
      api.addScore(action.playerId, 1);
      api.log(action.playerName + " scored (" + api.getScore(action.playerId) + ")");
      if (api.getScore(action.playerId) >= 10) {
        api.finishRankedHigh();
      }
    }
  }
};`,
  };
}
