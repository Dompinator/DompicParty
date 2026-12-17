import { useEffect, useRef } from 'react';
import type { CustomGameRuntimeState } from '../../shared/customGameTypes';
import type { Player } from '../../shared/types';

export interface CodeDispatchEvent {
  seq: number;
  action: {
    type: 'button' | 'input' | 'player_pick' | 'timer_end';
    playerId: string;
    playerName: string;
    buttonLabel?: string;
    value?: string;
    targetPlayerId?: string;
  };
}

interface CodeRunnerFrameProps {
  code: string;
  gameName: string;
  hasPoints: boolean;
  players: Player[];
  runKey: number;
  pendingAction: CodeDispatchEvent | null;
  onRuntimeUpdate: (runtime: CustomGameRuntimeState) => void;
  onError: (msg: string | null) => void;
}

const RUNNER_HTML = `<!doctype html>
<html>
<head><meta charset="utf-8" /></head>
<body>
<script>
(function () {
  var gameModule = null;
  var state = null;
  var playersList = [];
  var hasPoints = true;
  var timerHandle = null;

  function makeBlankState(title) {
    var scores = {};
    var order = [];
    for (var i = 0; i < playersList.length; i++) {
      scores[playersList[i].id] = 0;
      order.push(playersList[i].id);
    }
    return {
      currentSectionId: 'code',
      title: title || 'Custom Code Game',
      prompt: 'Ready to play!',
      elements: [],
      vars: {},
      playerScores: scores,
      playerGuesses: {},
      turnIndex: 0,
      turnOrder: order,
      timerRemaining: null,
      logs: [],
      audioQueue: [],
      finished: false,
      winnerHeadline: null,
      awards: []
    };
  }

  function emitState() {
    if (!state) return;
    parent.postMessage({ source: 'dompic-code-runner', type: 'state', runtime: state }, '*');
    state.audioQueue = [];
  }

  function emitError(err) {
    parent.postMessage({
      source: 'dompic-code-runner',
      type: 'error',
      message: err && err.message ? String(err.message) : String(err)
    }, '*');
  }

  function createApi() {
    return {
      getPlayers: function () {
        return playersList.map(function (p) { return { id: p.id, name: p.name }; });
      },
      setTitle: function (text) {
        state.title = String(text == null ? '' : text);
      },
      setPrompt: function (text) {
        state.prompt = String(text == null ? '' : text);
      },
      clearUI: function () {
        state.elements = [];
      },
      showButton: function (label) {
        var lbl = String(label || 'Tap!');
        var exists = state.elements.some(function (e) { return e.kind === 'button' && e.label === lbl; });
        if (!exists) {
          state.elements.push({ kind: 'button', id: 'btn-' + lbl, label: lbl });
        }
      },
      showInput: function (placeholder, buttonLabel) {
        if (!state.elements.some(function (e) { return e.kind === 'input'; })) {
          state.elements.push({
            kind: 'input',
            id: 'inp-main',
            label: String(buttonLabel || 'Submit'),
            placeholder: String(placeholder || 'Enter answer...')
          });
        }
      },
      showPlayerPicker: function (label) {
        if (!state.elements.some(function (e) { return e.kind === 'player_picker'; })) {
          state.elements.push({
            kind: 'player_picker',
            id: 'pick-main',
            label: String(label || 'Choose a player')
          });
        }
      },
      showMeter: function (label, varName, maxVal) {
        state.elements.push({
          kind: 'meter',
          id: 'meter-' + varName,
          label: String(label || 'Progress'),
          varName: String(varName || 'progress'),
          maxVal: Math.max(1, Number(maxVal || 10))
        });
      },
      setVar: function (key, val) {
        state.vars[String(key)] = val;
      },
      getVar: function (key, fallback) {
        return key in state.vars ? state.vars[key] : fallback;
      },
      addScore: function (playerId, amount) {
        state.playerScores[playerId] = (state.playerScores[playerId] || 0) + Number(amount || 0);
      },
      getScore: function (playerId) {
        return state.playerScores[playerId] || 0;
      },
      setGuess: function (playerId, val) {
        state.playerGuesses[playerId] = val;
      },
      getGuesses: function () {
        return Object.assign({}, state.playerGuesses);
      },
      nextTurn: function () {
        if (state.turnOrder.length > 0) {
          state.turnIndex = (state.turnIndex + 1) % state.turnOrder.length;
        }
      },
      getCurrentTurnPlayer: function () {
        var pid = state.turnOrder[state.turnIndex];
        return playersList.find(function (p) { return p.id === pid; }) || null;
      },
      startTimer: function (seconds) {
        if (timerHandle) clearInterval(timerHandle);
        state.timerRemaining = Math.max(1, Math.min(180, Math.round(Number(seconds || 10))));
        timerHandle = setInterval(function () {
          if (!state || state.finished || state.timerRemaining === null) {
            clearInterval(timerHandle);
            timerHandle = null;
            return;
          }
          state.timerRemaining -= 1;
          if (state.timerRemaining <= 0) {
            state.timerRemaining = 0;
            clearInterval(timerHandle);
            timerHandle = null;
            if (gameModule && typeof gameModule.onTimerEnd === 'function') {
              try {
                gameModule.onTimerEnd(createApi());
              } catch (e) {
                emitError(e);
              }
            } else if (gameModule && typeof gameModule.onAction === 'function') {
              try {
                gameModule.onAction(createApi(), { type: 'timer_end', playerId: '', playerName: 'Timer' });
              } catch (e) {
                emitError(e);
              }
            }
          }
          emitState();
        }, 1000);
      },
      playTone: function (hz, seconds) {
        state.audioQueue.push({ kind: 'tone', value: Number(hz || 440), duration: Number(seconds || 0.4) });
      },
      playFx: function (fx) {
        state.audioQueue.push({ kind: 'fx', value: String(fx || 'move') });
      },
      log: function (msg) {
        state.logs = [String(msg)].concat(state.logs).slice(0, 12);
      },
      finishRankedHigh: function () {
        var sorted = playersList.slice().sort(function (a, b) {
          return (state.playerScores[b.id] || 0) - (state.playerScores[a.id] || 0);
        });
        var pts = [5, 3, 1];
        var rank = 1;
        state.awards = sorted.map(function (pl, idx) {
          var sc = state.playerScores[pl.id] || 0;
          if (idx > 0 && sc !== (state.playerScores[sorted[idx - 1].id] || 0)) rank = idx + 1;
          return {
            playerId: pl.id,
            playerName: pl.name,
            placement: rank,
            pointsAwarded: hasPoints && rank <= 3 ? pts[rank - 1] : 0,
            winAwarded: rank === 1 ? 1 : 0,
            detail: 'Score: ' + sc
          };
        });
        state.finished = true;
        state.winnerHeadline = (state.awards[0] ? state.awards[0].playerName : 'Winner') + ' wins!';
        state.audioQueue.push({ kind: 'fx', value: 'win' });
      },
      finishRankedClosest: function (targetNumber) {
        var target = Number(targetNumber || 0);
        var entries = playersList.map(function (pl) {
          var raw = state.playerGuesses[pl.id];
          var num = Number(raw);
          var valid = raw !== undefined && !isNaN(num);
          return {
            pl: pl,
            valid: valid,
            num: num,
            diff: valid ? Math.abs(num - target) : 999999999
          };
        });
        entries.sort(function (a, b) { return a.diff - b.diff; });
        var pts = [5, 3, 1];
        var rank = 1;
        state.awards = entries.map(function (e, idx) {
          if (idx > 0 && e.diff !== entries[idx - 1].diff) rank = idx + 1;
          return {
            playerId: e.pl.id,
            playerName: e.pl.name,
            placement: rank,
            pointsAwarded: hasPoints && rank <= 3 ? pts[rank - 1] : 0,
            winAwarded: rank === 1 ? 1 : 0,
            detail: e.valid ? 'Guess: ' + e.num + ' (' + e.diff + ' off ' + target + ')' : 'No guess'
          };
        });
        state.finished = true;
        state.winnerHeadline = (state.awards[0] ? state.awards[0].playerName : 'Winner') + ' was closest to ' + target + '!';
        state.audioQueue.push({ kind: 'fx', value: 'win' });
      },
      finishWinner: function (playerId) {
        var winner = playersList.find(function (p) { return p.id === playerId; }) || playersList[0];
        state.awards = winner ? [{
          playerId: winner.id,
          playerName: winner.name,
          placement: 1,
          pointsAwarded: hasPoints ? 5 : 0,
          winAwarded: 1,
          detail: 'Round winner'
        }] : [];
        state.finished = true;
        state.winnerHeadline = (winner ? winner.name : 'Winner') + ' wins!';
        state.audioQueue.push({ kind: 'fx', value: 'win' });
      }
    };
  }

  function compileUserCode(rawCode) {
    var transformed = String(rawCode || '').replace(/export\\s+default\\s+/, 'return ');
    if (transformed.indexOf('return ') === -1) {
      transformed = 'return (' + transformed + ');';
    }
    var fn = new Function(transformed);
    return fn();
  }

  window.addEventListener('message', function (ev) {
    var data = ev.data;
    if (!data || data.source !== 'dompic-host') return;

    if (data.type === 'init') {
      if (timerHandle) { clearInterval(timerHandle); timerHandle = null; }
      playersList = Array.isArray(data.players) ? data.players : [];
      hasPoints = Boolean(data.hasPoints);
      state = makeBlankState(data.gameName);
      try {
        gameModule = compileUserCode(data.code);
        if (!gameModule || typeof gameModule.onStart !== 'function') {
          throw new Error('Your code must export default { onStart(api) { ... }, onAction(api, action) { ... } }');
        }
        emitError(null);
        gameModule.onStart(createApi());
        emitState();
      } catch (err) {
        emitError(err);
      }
    } else if (data.type === 'action') {
      if (!gameModule || !state || state.finished) return;
      try {
        if (typeof gameModule.onAction === 'function') {
          gameModule.onAction(createApi(), data.action);
        }
        emitState();
      } catch (err) {
        emitError(err);
      }
    }
  });
})();
</script>
</body>
</html>`;

export function CodeRunnerFrame({
  code,
  gameName,
  hasPoints,
  players,
  runKey,
  pendingAction,
  onRuntimeUpdate,
  onError,
}: CodeRunnerFrameProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastSeqRef = useRef<number>(0);

  useEffect(() => {
    const handler = (ev: MessageEvent) => {
      if (!ev.data || ev.data.source !== 'dompic-code-runner') return;
      if (ev.data.type === 'state' && ev.data.runtime) {
        onRuntimeUpdate(ev.data.runtime as CustomGameRuntimeState);
      } else if (ev.data.type === 'error') {
        onError(ev.data.message || null);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, [onRuntimeUpdate, onError]);

  const sendInit = () => {
    iframeRef.current?.contentWindow?.postMessage(
      {
        source: 'dompic-host',
        type: 'init',
        code,
        gameName,
        hasPoints,
        players: players.map((p) => ({ id: p.id, name: p.name })),
      },
      '*',
    );
  };

  useEffect(() => {
    sendInit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runKey, code, gameName, hasPoints, players.length]);

  useEffect(() => {
    if (pendingAction && pendingAction.seq !== lastSeqRef.current) {
      lastSeqRef.current = pendingAction.seq;
      iframeRef.current?.contentWindow?.postMessage(
        {
          source: 'dompic-host',
          type: 'action',
          action: pendingAction.action,
        },
        '*',
      );
    }
  }, [pendingAction]);

  return (
    <iframe
      ref={iframeRef}
      title="DompicPARTY Code Runner"
      sandbox="allow-scripts"
      srcDoc={RUNNER_HTML}
      onLoad={sendInit}
      className="hidden"
    />
  );
}
