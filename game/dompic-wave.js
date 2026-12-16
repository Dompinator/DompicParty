const STYLE_ID = "dompic-wave-styles";
const MIN_FREQUENCY = 100;
const MAX_FREQUENCY = 1000;
const TONE_DURATION = 0.95;

const CSS = [
  ".dp-wave-overlay{position:fixed;inset:0;z-index:40;overflow:auto;background:rgba(9,7,14,.975);color:#faf7fc;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}",
  ".dp-wave-wrap{width:min(1060px,100%);min-height:100%;margin:0 auto;padding:18px 22px 30px;display:flex;flex-direction:column;gap:20px}",
  ".dp-wave-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,.1)}",
  ".dp-wave-brand{font-size:16px;font-weight:900;letter-spacing:-.4px}.dp-wave-brand span{color:#ff65ad}",
  ".dp-wave-top-actions{display:flex;align-items:center;gap:9px}.dp-wave-round{padding:7px 10px;border:1px solid rgba(255,101,173,.22);border-radius:8px;color:#ffb6d5;background:rgba(255,101,173,.08);font-size:10px;font-weight:850;letter-spacing:1px;text-transform:uppercase}",
  ".dp-wave-button{min-height:40px;padding:10px 14px;border:1px solid rgba(255,255,255,.12);border-radius:10px;color:#eee7f2;background:#2b2236;font-size:11px;font-weight:800;cursor:pointer;transition:filter .15s,transform .15s}.dp-wave-button:hover{filter:brightness(1.12);transform:translateY(-1px)}.dp-wave-button:disabled{opacity:.42;cursor:not-allowed;transform:none}.dp-wave-button.primary{border:0;color:#28101d;background:linear-gradient(105deg,#ff65ad,#ff9acb)}.dp-wave-button.soft{background:rgba(255,255,255,.045)}",
  ".dp-wave-heading{text-align:center}.dp-wave-eyebrow{color:#dcaac5;font-size:9px;font-weight:850;letter-spacing:2.2px;text-transform:uppercase}.dp-wave-heading h1{margin:8px 0 8px;font-size:clamp(25px,4vw,36px);letter-spacing:-1.1px}.dp-wave-heading p{max-width:560px;margin:0 auto;color:#a99fb3;font-size:12px;line-height:1.7}",
  ".dp-wave-card{width:min(700px,100%);margin:0 auto;padding:22px;border:1px solid rgba(255,255,255,.1);border-radius:17px;background:linear-gradient(145deg,rgba(38,28,51,.97),rgba(25,20,35,.98));box-shadow:0 20px 60px rgba(0,0,0,.24)}",
  ".dp-wave-card h2{margin:0;font-size:19px;letter-spacing:-.4px}.dp-wave-muted{color:#a99fb3;font-size:11px;line-height:1.65}.dp-wave-player-name{margin:8px 0 6px;color:#ff9acb;font-size:24px;font-weight:900;letter-spacing:-.7px}.dp-wave-turn-count{display:inline-block;margin-bottom:14px;padding:6px 9px;border:1px solid rgba(255,255,255,.1);border-radius:8px;color:#cfc4d8;background:rgba(255,255,255,.035);font-size:10px;font-weight:750}",
  ".dp-wave-ready{text-align:center;padding:30px 18px}.dp-wave-ready-icon{width:62px;height:62px;display:grid;place-items:center;margin:0 auto 18px;border:1px solid rgba(255,101,173,.24);border-radius:19px;color:#ff90c3;background:rgba(255,101,173,.09);font-size:28px}.dp-wave-ready .dp-wave-button{margin-top:20px;min-width:190px}",
  ".dp-wave-active{display:flex;flex-direction:column;align-items:center;text-align:center}.dp-wave-listen{display:flex;flex-direction:column;align-items:center;gap:9px;margin:20px 0 10px}.dp-wave-listen-label{color:#c6b8d1;font-size:10px;font-weight:850;letter-spacing:1px;text-transform:uppercase}.dp-wave-audio-actions{display:flex;justify-content:center;flex-wrap:wrap;gap:8px}",
  ".dp-wave-dial-block{width:100%;display:flex;flex-direction:column;align-items:center;margin-top:18px}.dp-wave-dial-title{margin:0 0 13px;color:#eee7f2;font-size:12px;font-weight:800}.dp-wave-dial{position:relative;width:210px;height:210px;border-radius:50%;touch-action:none;cursor:grab;outline:none;background:radial-gradient(circle at center,#20182a 0 57%,transparent 58%)}.dp-wave-dial:active{cursor:grabbing}.dp-wave-dial:focus-visible{outline:2px solid #ff9acb;outline-offset:7px}.dp-wave-dial::before{content:'';position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 135deg,#ff65ad 0deg,#a77aff 270deg,#403448 270deg 360deg);-webkit-mask:radial-gradient(circle,transparent 62%,#000 64%);mask:radial-gradient(circle,transparent 62%,#000 64%)}",
  ".dp-wave-needle{position:absolute;top:15px;left:calc(50% - 2px);width:4px;height:86px;border-radius:4px;background:linear-gradient(#ffb5d6,#ff65ad);box-shadow:0 0 13px rgba(255,101,173,.45);transform-origin:50% 90px;pointer-events:none}",
  ".dp-wave-knob-center{position:absolute;left:50%;top:50%;width:122px;height:122px;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:translate(-50%,-50%);border:1px solid rgba(255,255,255,.1);border-radius:50%;background:radial-gradient(circle at 35% 25%,#3b2b4a,#1a1424 70%);box-shadow:0 9px 25px rgba(0,0,0,.35);pointer-events:none}.dp-wave-frequency{color:#fff;font-size:30px;font-weight:900;letter-spacing:-1.1px;font-variant-numeric:tabular-nums}.dp-wave-hz{margin-top:1px;color:#ff9acb;font-size:10px;font-weight:850;letter-spacing:1.5px}",
  ".dp-wave-dial-scale{width:260px;max-width:100%;display:flex;justify-content:space-between;margin-top:7px;color:#94899d;font-size:10px;font-weight:750}.dp-wave-dial-hint{margin-top:8px;color:#9e93a8;font-size:10px}.dp-wave-submit{width:min(340px,100%);margin-top:19px}.dp-wave-feedback{min-height:18px;margin-top:10px;color:#ffb6d5;font-size:10px;line-height:1.5}",
  ".dp-wave-results{display:flex;flex-direction:column;gap:14px}.dp-wave-result-hero{padding:18px;border:1px solid rgba(255,101,173,.22);border-radius:12px;background:rgba(255,101,173,.075);text-align:center}.dp-wave-result-hero strong{display:block;color:#ffacd0;font-size:23px;letter-spacing:-.6px}.dp-wave-result-hero span{display:block;margin-top:6px;color:#c7bacf;font-size:11px;line-height:1.6}.dp-wave-result-table{display:flex;flex-direction:column;gap:6px}.dp-wave-result-row{display:grid;grid-template-columns:30px minmax(0,1fr) auto auto;align-items:center;gap:9px;padding:10px 11px;border:1px solid rgba(255,255,255,.07);border-radius:9px;background:rgba(255,255,255,.025)}.dp-wave-result-row.winner{border-color:rgba(255,101,173,.3);background:rgba(255,101,173,.075)}.dp-wave-result-rank{color:#a89daf;font-size:10px;font-weight:900}.dp-wave-result-name{overflow:hidden;color:#f0e9f4;font-size:11px;font-weight:800;text-overflow:ellipsis;white-space:nowrap}.dp-wave-result-guess,.dp-wave-result-error{color:#c7bdcf;font-size:10px;font-variant-numeric:tabular-nums;white-space:nowrap}.dp-wave-result-error{color:#ffacd0;font-weight:800}.dp-wave-result-actions{display:flex;justify-content:center;flex-wrap:wrap;gap:9px;margin-top:5px}",
  ".dp-wave-rules{width:min(700px,100%);margin:0 auto;padding:12px 15px;border:1px solid rgba(255,255,255,.075);border-radius:10px;color:#968ba0;background:rgba(255,255,255,.02);font-size:10px;line-height:1.65;text-align:center}",
  ".dp-wave-error{width:min(560px,100%);margin:0 auto;padding:24px;border:1px solid rgba(255,101,173,.2);border-radius:15px;background:#1b1525;text-align:center}.dp-wave-error h2{margin:0 0 8px;font-size:19px}.dp-wave-error p{margin:0 0 18px;color:#b1a6bb;font-size:12px;line-height:1.6}",
  "@media(max-width:520px){.dp-wave-wrap{padding:12px 12px 22px;gap:15px}.dp-wave-top{align-items:flex-start}.dp-wave-brand{font-size:14px}.dp-wave-round{display:none}.dp-wave-card{padding:18px 14px}.dp-wave-ready{padding:23px 10px}.dp-wave-dial{width:194px;height:194px}.dp-wave-needle{height:78px;transform-origin:50% 82px}.dp-wave-knob-center{width:112px;height:112px}.dp-wave-frequency{font-size:27px}.dp-wave-dial-scale{width:235px}.dp-wave-result-row{grid-template-columns:23px minmax(0,1fr) auto}.dp-wave-result-error{grid-column:2/-1;text-align:right;margin-top:-3px}}"
].join("\n");

function addStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function randomFrequency() {
  const low = Math.log(MIN_FREQUENCY);
  const high = Math.log(MAX_FREQUENCY);
  return Math.round(Math.exp(low + Math.random() * (high - low)));
}

function clampFrequency(value) {
  return Math.max(MIN_FREQUENCY, Math.min(MAX_FREQUENCY, Math.round(value)));
}

function formatHz(value) {
  return Math.round(value).toLocaleString("en-US") + " Hz";
}

export default {
  id: "dompic-wave",
  name: "DompicWave",

  async start(context) {
    const players = Array.isArray(context.players) ? context.players.map(function (player, index) {
      return {
        id: player.id,
        name: String(player.name || ("Player " + (index + 1))).slice(0, 40)
      };
    }) : [];

    addStyles();

    const overlay = make("div", "dp-wave-overlay");
    overlay.innerHTML =
      '<div class="dp-wave-wrap">' +
        '<header class="dp-wave-top">' +
          '<div class="dp-wave-brand">DOMPIC <span>PARTY</span> <span style="color:#a99fb3;font-weight:600">/ DOMPICWAVE</span></div>' +
          '<div class="dp-wave-top-actions"><span class="dp-wave-round" data-role="round">ROUND 1</span><button class="dp-wave-button" type="button" data-action="exit">Return to lobby</button></div>' +
        '</header>' +
        '<section class="dp-wave-heading"><div class="dp-wave-eyebrow">Listen · Tune · Guess</div><h1>Find the frequency.</h1><p>A hidden tone will play. Turn the dial to guess its frequency as closely as possible. The closest guess wins the round.</p></section>' +
        '<main data-role="stage"></main>' +
        '<div class="dp-wave-rules">Frequency range: <strong>100–1,000 Hz</strong> · Every round winner earns <strong>+1 Lobby point</strong> · Guesses stay hidden until everyone has answered.</div>' +
      '</div>';

    document.body.append(overlay);

    const stage = overlay.querySelector('[data-role="stage"]');
    const roundLabel = overlay.querySelector('[data-role="round"]');
    const permanentListeners = [];
    let screenListeners = [];
    let audioContext = null;
    const activeAudio = new Set();
    let phase = "handoff";
    let roundNumber = 1;
    let turnIndex = 0;
    let targetFrequency = randomFrequency();
    let guessFrequency = clampFrequency(Math.sqrt(MIN_FREQUENCY * MAX_FREQUENCY));
    let guesses = [];
    let winners = [];
    let roundAwarded = false;
    let audioNotice = "";
    let closed = false;
    let resolveGame;

    const finished = new Promise(function (resolve) { resolveGame = resolve; });

    function listen(node, eventName, handler, list) {
      node.addEventListener(eventName, handler);
      list.push(function () { node.removeEventListener(eventName, handler); });
    }

    function bind(node, eventName, handler) {
      listen(node, eventName, handler, screenListeners);
    }

    function clearScreenListeners() {
      screenListeners.forEach(function (remove) { remove(); });
      screenListeners = [];
    }

    async function playTone(frequency) {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
          audioNotice = "This browser does not support Web Audio. Try a current version of Chrome, Edge or Safari.";
          render();
          return;
        }
        if (!audioContext || audioContext.state === "closed") audioContext = new AudioContextClass();
        if (audioContext.state === "suspended") await audioContext.resume();

        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.16, now + 0.035);
        gain.gain.setValueAtTime(0.16, now + 0.72);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + TONE_DURATION);
        oscillator.connect(gain);
        gain.connect(audioContext.destination);
        const audioItem = { oscillator: oscillator, gain: gain };
        activeAudio.add(audioItem);
        oscillator.addEventListener("ended", function () { activeAudio.delete(audioItem); });
        oscillator.start(now);
        oscillator.stop(now + TONE_DURATION + 0.02);
        audioNotice = "";
      } catch (error) {
        audioNotice = "The sound could not be played. Check your browser's audio permission and try again.";
      }
      const feedback = stage.querySelector('[data-role="audio-feedback"]');
      if (feedback) feedback.textContent = audioNotice;
    }

    async function stopAudio() {
      if (audioContext && audioContext.state !== "closed") {
        const now = audioContext.currentTime;
        activeAudio.forEach(function (item) {
          try {
            item.gain.gain.cancelScheduledValues(now);
            item.gain.gain.setValueAtTime(0.0001, now);
            item.oscillator.stop(now + 0.025);
          } catch (error) {
            // The tone may already have stopped naturally.
          }
        });
        activeAudio.clear();
        try { await audioContext.close(); } catch (error) {}
      }
      audioContext = null;
    }

    async function closeGame() {
      if (closed) return;
      closed = true;
      clearScreenListeners();
      permanentListeners.forEach(function (remove) { remove(); });
      await stopAudio();
      overlay.remove();
      if (typeof context.returnToLobby === "function") context.returnToLobby();
      resolveGame();
    }

    function createButton(label, className, handler) {
      const button = make("button", "dp-wave-button " + (className || ""), label);
      button.type = "button";
      bind(button, "click", handler);
      return button;
    }

    function startPlayerTurn() {
      phase = "active";
      guessFrequency = clampFrequency(Math.sqrt(MIN_FREQUENCY * MAX_FREQUENCY));
      audioNotice = "";
      render();
      playTone(targetFrequency);
    }

    function submitGuess() {
      if (phase !== "active" || guesses.some(function (entry) { return entry.playerId === players[turnIndex].id; })) return;
      const player = players[turnIndex];
      guesses.push({
        playerId: player.id,
        playerName: player.name,
        frequency: guessFrequency,
        difference: Math.abs(guessFrequency - targetFrequency)
      });

      if (turnIndex < players.length - 1) {
        turnIndex += 1;
        phase = "handoff";
        audioNotice = "";
        render();
      } else {
        finishRound();
      }
    }

    function finishRound() {
      if (phase === "results") return;
      const closestDifference = Math.min.apply(null, guesses.map(function (entry) { return entry.difference; }));
      winners = guesses.filter(function (entry) { return entry.difference === closestDifference; });
      phase = "results";

      if (!roundAwarded) {
        roundAwarded = true;
        if (typeof context.reportRoundWinner === "function") {
          winners.forEach(function (winner) {
            context.reportRoundWinner(winner.playerId);
          });
        }
      }
      render();
    }

    function nextRound() {
      if (phase !== "results") return;
      roundNumber += 1;
      turnIndex = 0;
      targetFrequency = randomFrequency();
      guessFrequency = clampFrequency(Math.sqrt(MIN_FREQUENCY * MAX_FREQUENCY));
      guesses = [];
      winners = [];
      roundAwarded = false;
      audioNotice = "";
      phase = "handoff";
      render();
    }

    function setGuessFrequency(value) {
      guessFrequency = clampFrequency(value);
      const frequency = stage.querySelector('[data-role="frequency"]');
      const dial = stage.querySelector('[data-role="dial"]');
      const needle = stage.querySelector('[data-role="needle"]');
      if (frequency) frequency.textContent = guessFrequency.toLocaleString("en-US");
      if (dial) {
        dial.setAttribute("aria-valuenow", String(guessFrequency));
        dial.setAttribute("aria-valuetext", formatHz(guessFrequency));
      }
      if (needle) {
        const progress = Math.log(guessFrequency / MIN_FREQUENCY) / Math.log(MAX_FREQUENCY / MIN_FREQUENCY);
        needle.style.transform = "rotate(" + (-135 + progress * 270) + "deg)";
      }
    }

    function renderHandoff() {
      const player = players[turnIndex];
      const card = make("section", "dp-wave-card dp-wave-ready");
      card.append(make("div", "dp-wave-ready-icon", "♫"));
      card.append(make("div", "dp-wave-eyebrow", turnIndex === 0 ? "First player" : "Next player"));
      card.append(make("div", "dp-wave-player-name", player.name));
      card.append(make("p", "dp-wave-muted", "Pass the device to this player. Previous guesses are hidden. When they're ready, they'll hear the same target tone and make their own guess."));
      card.append(make("div", "dp-wave-turn-count", "PLAYER " + (turnIndex + 1) + " OF " + players.length));
      card.append(createButton("I'm ready — play the sound", "primary", startPlayerTurn));
      stage.append(card);
    }

    function renderActive() {
      const player = players[turnIndex];
      const card = make("section", "dp-wave-card dp-wave-active");
      card.append(make("div", "dp-wave-turn-count", "PLAYER " + (turnIndex + 1) + " OF " + players.length + " · ROUND " + roundNumber));
      card.append(make("h2", "", player.name + "’s turn"));
      card.append(make("p", "dp-wave-muted", "Listen to the hidden tone. Then turn the dial to estimate its frequency. You can replay the tone as often as you need."));

      const listenBlock = make("div", "dp-wave-listen");
      listenBlock.append(make("div", "dp-wave-listen-label", "Target sound"));
      const audioActions = make("div", "dp-wave-audio-actions");
      audioActions.append(createButton("▶  Hear target again", "soft", function () { playTone(targetFrequency); }));
      audioActions.append(createButton("♫  Preview my guess", "soft", function () { playTone(guessFrequency); }));
      listenBlock.append(audioActions);
      card.append(listenBlock);

      const dialBlock = make("div", "dp-wave-dial-block");
      dialBlock.append(make("div", "dp-wave-dial-title", "Turn the frequency dial"));
      const dial = make("div", "dp-wave-dial");
      dial.tabIndex = 0;
      dial.setAttribute("role", "slider");
      dial.setAttribute("aria-label", "Your frequency guess");
      dial.setAttribute("aria-valuemin", String(MIN_FREQUENCY));
      dial.setAttribute("aria-valuemax", String(MAX_FREQUENCY));
      dial.setAttribute("aria-valuenow", String(guessFrequency));
      dial.setAttribute("aria-valuetext", formatHz(guessFrequency));

      const needle = make("div", "dp-wave-needle");
      needle.setAttribute("data-role", "needle");
      const center = make("div", "dp-wave-knob-center");
      center.append(make("div", "dp-wave-frequency", guessFrequency.toLocaleString("en-US")));
      center.lastChild.setAttribute("data-role", "frequency");
      center.append(make("div", "dp-wave-hz", "HERTZ"));
      dial.append(needle, center);
      dialBlock.append(dial);

      const scale = make("div", "dp-wave-dial-scale");
      scale.append(make("span", "", "100 Hz"), make("span", "", "1,000 Hz"));
      dialBlock.append(scale);
      dialBlock.append(make("div", "dp-wave-dial-hint", "Drag around the dial or use the arrow keys."));
      card.append(dialBlock);

      card.append(createButton("Lock in my guess", "primary dp-wave-submit", submitGuess));
      const feedback = make("div", "dp-wave-feedback", audioNotice);
      feedback.setAttribute("data-role", "audio-feedback");
      card.append(feedback);
      stage.append(card);

      setGuessFrequency(guessFrequency);

      let dragging = false;
      function updateFromPointer(event) {
        const rect = dial.getBoundingClientRect();
        const dx = event.clientX - (rect.left + rect.width / 2);
        const dy = event.clientY - (rect.top + rect.height / 2);
        let angle = Math.atan2(dy, dx) * 180 / Math.PI;
        if (angle < 0) angle += 360;
        let progress = (angle - 135 + 360) % 360;
        if (progress > 270) {
          const distanceToStart = 360 - progress;
          const distanceToEnd = progress - 270;
          progress = distanceToStart < distanceToEnd ? 0 : 270;
        }
        const normalized = progress / 270;
        const value = MIN_FREQUENCY * Math.pow(MAX_FREQUENCY / MIN_FREQUENCY, normalized);
        setGuessFrequency(value);
      }

      bind(dial, "pointerdown", function (event) {
        dragging = true;
        if (dial.setPointerCapture) dial.setPointerCapture(event.pointerId);
        updateFromPointer(event);
      });
      bind(dial, "pointermove", function (event) {
        if (dragging) updateFromPointer(event);
      });
      bind(dial, "pointerup", function () { dragging = false; });
      bind(dial, "pointercancel", function () { dragging = false; });
      bind(dial, "lostpointercapture", function () { dragging = false; });
      bind(dial, "keydown", function (event) {
        const step = Math.max(1, Math.round(guessFrequency * 0.02));
        if (event.key === "ArrowRight" || event.key === "ArrowUp") {
          event.preventDefault();
          setGuessFrequency(guessFrequency + step);
        } else if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
          event.preventDefault();
          setGuessFrequency(guessFrequency - step);
        } else if (event.key === "PageUp") {
          event.preventDefault();
          setGuessFrequency(guessFrequency * 1.15);
        } else if (event.key === "PageDown") {
          event.preventDefault();
          setGuessFrequency(guessFrequency / 1.15);
        } else if (event.key === "Home") {
          event.preventDefault();
          setGuessFrequency(MIN_FREQUENCY);
        } else if (event.key === "End") {
          event.preventDefault();
          setGuessFrequency(MAX_FREQUENCY);
        }
      });
    }

    function renderResults() {
      const sorted = guesses.slice().sort(function (a, b) {
        return a.difference - b.difference || a.playerName.localeCompare(b.playerName);
      });
      const card = make("section", "dp-wave-card dp-wave-results");
      const hero = make("div", "dp-wave-result-hero");
      const isTie = winners.length > 1;
      hero.append(make("strong", "", isTie ? "It's a tie!" : winners[0].playerName + " wins!"));
      const winnerNames = winners.map(function (winner) { return winner.playerName; }).join(", ");
      hero.append(make("span", "", "The target was " + formatHz(targetFrequency) + ". " + winnerNames + (isTie ? " were equally close. Each receives +1 Lobby point." : " was closest and earns +1 Lobby point.")));
      card.append(hero);

      const table = make("div", "dp-wave-result-table");
      sorted.forEach(function (entry, index) {
        const isWinner = winners.some(function (winner) { return winner.playerId === entry.playerId; });
        const row = make("div", "dp-wave-result-row" + (isWinner ? " winner" : ""));
        row.append(make("span", "dp-wave-result-rank", "#" + (index + 1)));
        row.append(make("span", "dp-wave-result-name", entry.playerName + (isWinner ? " · WINNER" : "")));
        row.append(make("span", "dp-wave-result-guess", formatHz(entry.frequency)));
        row.append(make("span", "dp-wave-result-error", Math.abs(entry.difference) + " Hz off"));
        table.append(row);
      });
      card.append(table);

      const note = make("p", "dp-wave-muted", "Closest frequency wins the round. The lobby awards one point per round winner; it does not use 5/3/1 placement points.");
      card.append(note);

      const actions = make("div", "dp-wave-result-actions");
      actions.append(createButton("Next round", "primary", nextRound));
      actions.append(createButton("Return to lobby", "", closeGame));
      card.append(actions);
      stage.append(card);
    }

    function renderError(message) {
      const card = make("section", "dp-wave-error");
      card.append(make("h2", "", "DompicWave can't start"));
      card.append(make("p", "", message));
      card.append(createButton("Return to lobby", "primary", closeGame));
      stage.append(card);
    }

    function render() {
      if (closed) return;
      clearScreenListeners();
      stage.replaceChildren();
      roundLabel.textContent = "ROUND " + roundNumber;

      if (players.length < 2) {
        renderError("DompicWave needs at least 2 players. Add another player to the lobby, or enable solo mode to create two player slots.");
      } else if (players.length > 20) {
        renderError("DompicWave supports a maximum of 20 players.");
      } else if (phase === "handoff") {
        renderHandoff();
      } else if (phase === "active") {
        renderActive();
      } else if (phase === "results") {
        renderResults();
      }
    }

    const exitButton = overlay.querySelector('[data-action="exit"]');
    listen(exitButton, "click", closeGame, permanentListeners);
    listen(document, "keydown", function (event) {
      if (event.key === "Escape") closeGame();
    }, permanentListeners);

    render();
    return finished;
  }
};
