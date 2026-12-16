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
  ".dp-wave-dial-block{width:100%;display:flex;flex-direction:column;align-items:center;margin-top:18px}.dp-wave-dial-title{margin:0 0 15px;color:#eee7f2;font-size:12px;font-weight:800;letter-spacing:.3px}",
  ".dp-wave-dial{position:relative;width:266px;height:266px;--tick-radius:126px;border-radius:50%;touch-action:none;cursor:grab;outline:none;isolation:isolate;background:radial-gradient(circle at 50% 48%,#362840 0 52%,#21182b 53% 64%,#17121f 65% 100%);border:1px solid rgba(255,255,255,.12);box-shadow:inset 0 2px 6px rgba(255,255,255,.11),inset 0 -12px 25px rgba(0,0,0,.55),0 18px 40px rgba(0,0,0,.35)}.dp-wave-dial:active{cursor:grabbing}.dp-wave-dial:focus-visible{outline:2px solid #ff9acb;outline-offset:7px}.dp-wave-dial::before{content:'';position:absolute;inset:5px;border-radius:50%;background:conic-gradient(from 135deg,#ff65ad 0deg,#ff9acb 90deg,#a77aff 220deg,#51405f 270deg,#51405f 360deg);-webkit-mask:radial-gradient(circle,transparent 71%,#000 72% 77%,transparent 78%);mask:radial-gradient(circle,transparent 71%,#000 72% 77%,transparent 78%);filter:drop-shadow(0 0 7px rgba(255,101,173,.3));pointer-events:none}",
  ".dp-wave-tick{position:absolute;top:50%;left:50%;width:2px;height:8px;border-radius:2px;background:rgba(224,211,235,.48);transform:translate(-50%,-50%) rotate(var(--tick-angle)) translateY(calc(-1 * var(--tick-radius)));pointer-events:none}.dp-wave-tick.major{width:3px;height:13px;background:#ffe0ef;box-shadow:0 0 5px rgba(255,101,173,.3)}",
  ".dp-wave-rotor{position:absolute;left:50%;top:50%;width:174px;height:174px;border-radius:50%;transform:translate(-50%,-50%) rotate(-135deg);background:repeating-conic-gradient(from 0deg,#5b4b66 0deg 1.1deg,#33283e 1.2deg 3.2deg);border:1px solid rgba(255,255,255,.2);box-shadow:inset 0 3px 8px rgba(255,255,255,.12),inset 0 -10px 18px rgba(0,0,0,.55),0 10px 22px rgba(0,0,0,.38);pointer-events:none}.dp-wave-rotor::before{content:'';position:absolute;inset:5px;border-radius:50%;background:radial-gradient(circle at 35% 23%,#71627c 0,#42344d 37%,#2a2134 72%,#1b1523 100%);border:1px solid rgba(255,255,255,.13);box-shadow:inset 0 2px 5px rgba(255,255,255,.17),inset 0 -7px 15px rgba(0,0,0,.45)}.dp-wave-rotor-marker{position:absolute;z-index:2;top:8px;left:calc(50% - 3px);width:6px;height:24px;border-radius:5px;background:linear-gradient(#fff0f8,#ff65ad 65%,#c82b78);box-shadow:0 0 12px rgba(255,101,173,.85)}",
  ".dp-wave-knob-center{position:absolute;z-index:3;left:50%;top:50%;width:126px;height:126px;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:translate(-50%,-50%);border:1px solid rgba(255,255,255,.22);border-radius:50%;background:radial-gradient(circle at 33% 24%,#4a3b57 0,#30253a 49%,#1b1524 100%);box-shadow:inset 0 2px 6px rgba(255,255,255,.16),inset 0 -7px 13px rgba(0,0,0,.5),0 5px 14px rgba(0,0,0,.35);pointer-events:none}.dp-wave-knob-center::before{content:'';position:absolute;inset:7px;border:1px solid rgba(255,255,255,.07);border-radius:50%}.dp-wave-frequency{position:relative;color:#fff;font-size:29px;font-weight:900;letter-spacing:-1.1px;font-variant-numeric:tabular-nums;text-shadow:0 2px 10px rgba(255,101,173,.25)}.dp-wave-hz{position:relative;margin-top:2px;color:#ff9acb;font-size:9px;font-weight:900;letter-spacing:2px}",
  ".dp-wave-dial-scale{width:300px;max-width:100%;display:flex;justify-content:space-between;margin-top:9px;color:#b1a3bc;font-size:10px;font-weight:800}.dp-wave-dial-hint{margin-top:9px;color:#b6a9c1;font-size:10px}.dp-wave-submit{width:min(340px,100%);margin-top:19px}.dp-wave-feedback{min-height:18px;margin-top:10px;color:#ffb6d5;font-size:10px;line-height:1.5}",
  ".dp-wave-results{display:flex;flex-direction:column;gap:14px}.dp-wave-result-hero{padding:18px;border:1px solid rgba(255,101,173,.22);border-radius:12px;background:rgba(255,101,173,.075);text-align:center}.dp-wave-result-hero strong{display:block;color:#ffacd0;font-size:23px;letter-spacing:-.6px}.dp-wave-result-hero span{display:block;margin-top:6px;color:#c7bacf;font-size:11px;line-height:1.6}.dp-wave-result-table{display:flex;flex-direction:column;gap:6px}.dp-wave-result-row{display:grid;grid-template-columns:30px minmax(0,1fr) auto auto;align-items:center;gap:9px;padding:10px 11px;border:1px solid rgba(255,255,255,.07);border-radius:9px;background:rgba(255,255,255,.025)}.dp-wave-result-row.winner{border-color:rgba(255,101,173,.3);background:rgba(255,101,173,.075)}.dp-wave-result-rank{color:#a89daf;font-size:10px;font-weight:900}.dp-wave-result-name{overflow:hidden;color:#f0e9f4;font-size:11px;font-weight:800;text-overflow:ellipsis;white-space:nowrap}.dp-wave-result-guess,.dp-wave-result-error{color:#c7bdcf;font-size:10px;font-variant-numeric:tabular-nums;white-space:nowrap}.dp-wave-result-error{color:#ffacd0;font-weight:800}.dp-wave-result-actions{display:flex;justify-content:center;flex-wrap:wrap;gap:9px;margin-top:5px}",
  ".dp-wave-rules{width:min(700px,100%);margin:0 auto;padding:12px 15px;border:1px solid rgba(255,255,255,.075);border-radius:10px;color:#968ba0;background:rgba(255,255,255,.02);font-size:10px;line-height:1.65;text-align:center}",
  ".dp-wave-error{width:min(560px,100%);margin:0 auto;padding:24px;border:1px solid rgba(255,101,173,.2);border-radius:15px;background:#1b1525;text-align:center}.dp-wave-error h2{margin:0 0 8px;font-size:19px}.dp-wave-error p{margin:0 0 18px;color:#b1a6bb;font-size:12px;line-height:1.6}",
  "@media(max-width:520px){.dp-wave-wrap{padding:12px 12px 22px;gap:15px}.dp-wave-top{align-items:flex-start}.dp-wave-brand{font-size:14px}.dp-wave-round{display:none}.dp-wave-card{padding:18px 14px}.dp-wave-ready{padding:23px 10px}.dp-wave-dial{width:218px;height:218px;--tick-radius:101px}.dp-wave-rotor{width:148px;height:148px}.dp-wave-knob-center{width:112px;height:112px}.dp-wave-frequency{font-size:27px}.dp-wave-dial-scale{width:235px}.dp-wave-result-row{grid-template-columns:23px minmax(0,1fr) auto}.dp-wave-result-error{grid-column:2/-1;text-align:right;margin-top:-3px}}"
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

    let sweepAudio = null;
    let sweepRequested = false;

    function getAudioContext() {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error("This browser does not support Web Audio.");
      if (!audioContext || audioContext.state === "closed") audioContext = new AudioContextClass();
      return audioContext;
    }

    async function playTone(frequency) {
      try {
        await stopSweepTone();
        const ctx = getAudioContext();
        if (ctx.state === "suspended") await ctx.resume();

        const now = ctx.currentTime;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(frequency, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(0.13, now + 0.035);
        gain.gain.setValueAtTime(0.13, now + 0.72);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + TONE_DURATION);
        oscillator.connect(gain);
        gain.connect(ctx.destination);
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

    async function startSweepTone() {
      try {
        if (sweepAudio || !sweepRequested || phase !== "active" || closed) return;
        const ctx = getAudioContext();
        if (ctx.state === "suspended") await ctx.resume();
        if (sweepAudio || !sweepRequested || phase !== "active" || closed) return;

        const now = ctx.currentTime;
        const oscillator = ctx.createOscillator();
        const gain = ctx.createGain();
        oscillator.type = "sine";
        oscillator.frequency.setValueAtTime(guessFrequency, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.105, now + 0.045);
        oscillator.connect(gain);
        gain.connect(ctx.destination);

        const item = { oscillator: oscillator, gain: gain };
        sweepAudio = item;
        activeAudio.add(item);
        oscillator.addEventListener("ended", function () {
          activeAudio.delete(item);
          if (sweepAudio === item) sweepAudio = null;
        });
        oscillator.start(now);
        audioNotice = "";
      } catch (error) {
        audioNotice = "Live tuning audio is unavailable. Check your browser's audio permission.";
      }
      const feedback = stage.querySelector('[data-role="audio-feedback"]');
      if (feedback) feedback.textContent = audioNotice;
    }

    function updateSweepTone(frequency) {
      if (!sweepAudio || !audioContext || audioContext.state === "closed") return;
      const now = audioContext.currentTime;
      try {
        sweepAudio.oscillator.frequency.setTargetAtTime(frequency, now, 0.025);
      } catch (error) {
        // Ignore updates if the oscillator is already stopping.
      }
    }

    async function stopSweepTone() {
      const item = sweepAudio;
      sweepRequested = false;
      sweepAudio = null;
      if (!item || !audioContext || audioContext.state === "closed") return;
      const now = audioContext.currentTime;
      try {
        item.gain.gain.cancelScheduledValues(now);
        item.gain.gain.setTargetAtTime(0.0001, now, 0.025);
        item.oscillator.stop(now + 0.12);
      } catch (error) {
        // The oscillator may already have stopped.
      }
    }

    async function stopAudio() {
      await stopSweepTone();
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
      sweepRequested = false;
      sweepAudio = null;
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
      stopSweepTone();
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
      const rotor = stage.querySelector('[data-role="rotor"]');
      if (frequency) frequency.textContent = guessFrequency.toLocaleString("en-US");
      if (dial) {
        dial.setAttribute("aria-valuenow", String(guessFrequency));
        dial.setAttribute("aria-valuetext", formatHz(guessFrequency));
      }
      const progress = Math.log(guessFrequency / MIN_FREQUENCY) / Math.log(MAX_FREQUENCY / MIN_FREQUENCY);
      const angle = -135 + progress * 270;
      if (rotor) rotor.style.transform = "translate(-50%,-50%) rotate(" + angle + "deg)";
      updateSweepTone(guessFrequency);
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

      for (let tick = 0; tick <= 36; tick += 1) {
        const mark = make("span", "dp-wave-tick" + (tick % 3 === 0 ? " major" : ""));
        mark.style.transform = "rotate(" + (-135 + tick * 7.5) + "deg)";
        dial.append(mark);
      }

      const rotor = make("div", "dp-wave-rotor");
      rotor.setAttribute("data-role", "rotor");
      rotor.append(make("span", "dp-wave-rotor-marker"));
      const center = make("div", "dp-wave-knob-center");
      center.append(make("div", "dp-wave-frequency", guessFrequency.toLocaleString("en-US")));
      center.lastChild.setAttribute("data-role", "frequency");
      center.append(make("div", "dp-wave-hz", "HERTZ"));
      dial.append(rotor, center);
      dialBlock.append(dial);

      const scale = make("div", "dp-wave-dial-scale");
      scale.append(make("span", "", "100 Hz"), make("span", "", "1,000 Hz"));
      dialBlock.append(scale);
      dialBlock.append(make("div", "dp-wave-dial-hint", "Press and turn the knob — its pitch follows your movement. Arrow keys also tune it."));
      card.append(dialBlock);

      card.append(createButton("Lock in my guess", "primary dp-wave-submit", submitGuess));
      const feedback = make("div", "dp-wave-feedback", audioNotice);
      feedback.setAttribute("data-role", "audio-feedback");
      card.append(feedback);
      stage.append(card);

      setGuessFrequency(guessFrequency);

      let dragging = false;
      let keyTuning = false;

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
        if (event.button !== undefined && event.button !== 0) return;
        dragging = true;
        sweepRequested = true;
        if (dial.setPointerCapture) dial.setPointerCapture(event.pointerId);
        updateFromPointer(event);
        startSweepTone();
      });
      bind(dial, "pointermove", function (event) {
        if (dragging) updateFromPointer(event);
      });
      bind(dial, "pointerup", function () {
        dragging = false;
        sweepRequested = false;
        stopSweepTone();
      });
      bind(dial, "pointercancel", function () {
        dragging = false;
        stopSweepTone();
      });
      bind(dial, "lostpointercapture", function () {
        dragging = false;
        stopSweepTone();
      });
      bind(dial, "keydown", function (event) {
        const step = Math.max(1, Math.round(guessFrequency * 0.02));
        let nextValue = null;
        if (event.key === "ArrowRight" || event.key === "ArrowUp") nextValue = guessFrequency + step;
        else if (event.key === "ArrowLeft" || event.key === "ArrowDown") nextValue = guessFrequency - step;
        else if (event.key === "PageUp") nextValue = guessFrequency * 1.15;
        else if (event.key === "PageDown") nextValue = guessFrequency / 1.15;
        else if (event.key === "Home") nextValue = MIN_FREQUENCY;
        else if (event.key === "End") nextValue = MAX_FREQUENCY;

        if (nextValue !== null) {
          event.preventDefault();
          const wasTuning = keyTuning;
          setGuessFrequency(nextValue);
          keyTuning = true;
          sweepRequested = true;
          if (!wasTuning) startSweepTone();
        }
      });
      bind(dial, "keyup", function (event) {
        if (["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"].includes(event.key)) {
          keyTuning = false;
          sweepRequested = false;
          stopSweepTone();
        }
      });
      bind(dial, "blur", function () {
        dragging = false;
        if (keyTuning) keyTuning = false;
        sweepRequested = false;
        stopSweepTone();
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
