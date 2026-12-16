import { Chess } from "https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm";

const STYLE_ID = "dompic-chess-styles";
const PIECES = {
  w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
  b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟︎" }
};

const CSS = [
  ".dp-chess-overlay{position:fixed;inset:0;z-index:40;overflow:auto;background:rgba(9,7,14,.97);color:#faf7fc;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}",
  ".dp-chess-wrap{width:min(1180px,100%);min-height:100%;margin:0 auto;padding:18px 22px 28px;display:flex;flex-direction:column;gap:16px}",
  ".dp-chess-top{display:flex;align-items:center;justify-content:space-between;gap:12px;padding-bottom:14px;border-bottom:1px solid rgba(255,255,255,.1)}",
  ".dp-chess-brand{font-weight:900;letter-spacing:-.4px;font-size:16px}.dp-chess-brand span{color:#ff65ad}",
  ".dp-chess-top-right{display:flex;align-items:center;gap:9px}.dp-chess-tag{font-size:10px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#ffacd0;background:rgba(255,101,173,.1);border:1px solid rgba(255,101,173,.2);padding:7px 10px;border-radius:8px}",
  ".dp-chess-btn{border:1px solid rgba(255,255,255,.12);border-radius:9px;padding:10px 13px;color:#eee7f2;background:#2b2236;font-size:11px;font-weight:800;cursor:pointer}.dp-chess-btn:hover{filter:brightness(1.13)}.dp-chess-btn:disabled{opacity:.35;cursor:not-allowed}.dp-chess-btn.primary{border:0;color:#28101d;background:linear-gradient(105deg,#ff65ad,#ff9acb)}.dp-chess-btn.danger{color:#ffc3d9;background:#3a2031;border-color:rgba(255,101,173,.19)}",
  ".dp-chess-heading{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}.dp-chess-heading h2{margin:0;font-size:24px;letter-spacing:-.8px}.dp-chess-heading p{margin:5px 0 0;color:#a99fb3;font-size:11px;line-height:1.5}",
  ".dp-chess-layout{display:grid;grid-template-columns:minmax(0,660px) minmax(245px,1fr);gap:18px;align-items:start}",
  ".dp-chess-board-wrap{padding:12px;border:1px solid rgba(255,255,255,.1);border-radius:15px;background:#1a1424;box-shadow:0 18px 55px rgba(0,0,0,.24)}",
  ".dp-chess-board{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));width:100%;aspect-ratio:1/1;overflow:hidden;border-radius:7px;user-select:none}",
  ".dp-chess-square{position:relative;display:grid;place-items:center;min-width:0;min-height:0;padding:0;border:0;border-radius:0;cursor:pointer;font-family:'Segoe UI Symbol','DejaVu Sans',serif;font-size:clamp(23px,5.1vw,58px);line-height:1}",
  ".dp-chess-square.light{background:#e8d7bd}.dp-chess-square.dark{background:#8c6684}.dp-chess-square.white-piece{color:#fffaf0;text-shadow:0 1px 2px #3a2b36,0 0 2px #3a2b36;-webkit-text-stroke:.45px #493b44}.dp-chess-square.black-piece{color:#211824;text-shadow:0 1px 1px rgba(255,255,255,.25)}",
  ".dp-chess-square.selected{box-shadow:inset 0 0 0 4px #ff5ba8;z-index:1}.dp-chess-square.last{background-image:linear-gradient(rgba(255,210,75,.38),rgba(255,210,75,.38))}.dp-chess-square.check{box-shadow:inset 0 0 0 4px #ff5050}.dp-chess-square:focus-visible{outline:3px solid #fff;outline-offset:-4px;z-index:2}",
  ".dp-chess-square .coord{position:absolute;left:4px;top:3px;color:rgba(24,18,29,.72);font-family:Inter,system-ui,sans-serif;font-size:9px;font-weight:800;line-height:1;pointer-events:none}",
  ".dp-chess-square .target-dot{position:absolute;width:24%;height:24%;border-radius:50%;background:rgba(35,25,40,.35);pointer-events:none}.dp-chess-square .target-ring{position:absolute;inset:5%;border:4px solid rgba(35,25,40,.4);border-radius:50%;pointer-events:none}",
  ".dp-chess-under{display:flex;justify-content:space-between;gap:10px;padding:10px 3px 1px;color:#a99fb3;font-size:10px}",
  ".dp-chess-side{display:flex;flex-direction:column;gap:12px;min-width:0}.dp-chess-card{padding:15px;border:1px solid rgba(255,255,255,.1);border-radius:13px;background:#1b1525}",
  ".dp-chess-card h3{margin:0 0 12px;color:#eee6f3;font-size:11px;font-weight:850;letter-spacing:1px;text-transform:uppercase}",
  ".dp-chess-status{padding:12px;border-radius:10px;background:rgba(255,101,173,.075);border:1px solid rgba(255,101,173,.16)}.dp-chess-status strong{display:block;font-size:13px}.dp-chess-status span{display:block;margin-top:5px;color:#b1a6bb;font-size:10px;line-height:1.5}",
  ".dp-chess-turns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}.dp-chess-player{padding:10px;border-radius:9px;background:rgba(255,255,255,.035);border:1px solid transparent}.dp-chess-player.active{border-color:rgba(255,101,173,.34);background:rgba(255,101,173,.075)}.dp-chess-player small{display:block;color:#9d92a8;font-size:9px;text-transform:uppercase;letter-spacing:.7px}.dp-chess-player b{display:block;margin-top:5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:11px}",
  ".dp-chess-moves{max-height:215px;overflow:auto;display:flex;flex-direction:column;gap:5px}.dp-chess-move-row{display:grid;grid-template-columns:27px 1fr 1fr;gap:8px;padding:6px 8px;border-radius:7px;background:rgba(255,255,255,.025);font-size:10px}.dp-chess-move-row span:first-child{color:#82788d}.dp-chess-move-row b{font-weight:700;color:#e3dce9}.dp-chess-empty{color:#978da2;font-size:10px}",
  ".dp-chess-promotion{display:flex;gap:7px;margin-top:10px}.dp-chess-promotion button{flex:1;padding:8px 4px;border:1px solid rgba(255,101,173,.28);border-radius:8px;color:#fff;background:#30243c;font-size:24px;cursor:pointer}",
  ".dp-chess-result{margin-top:12px;padding:13px;border:1px solid rgba(167,122,255,.25);border-radius:10px;background:rgba(167,122,255,.09)}.dp-chess-result strong{display:block;font-size:13px}.dp-chess-result p{margin:6px 0 0;color:#c1b4d2;font-size:10px;line-height:1.6}.dp-chess-result-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}",
  ".dp-chess-note{color:#91869b;font-size:10px;line-height:1.6}.dp-chess-actions{display:flex;flex-wrap:wrap;gap:8px}.dp-chess-bracket{display:flex;flex-direction:column;gap:8px}.dp-chess-bracket-row{display:flex;align-items:center;justify-content:space-between;gap:8px;color:#d9d0e1;font-size:10px}.dp-chess-bracket-row span:last-child{color:#a99eb5;text-align:right}",
  "@media(max-width:820px){.dp-chess-layout{grid-template-columns:minmax(0,1fr)}.dp-chess-side{display:grid;grid-template-columns:1fr 1fr}.dp-chess-side .dp-chess-card:first-child{grid-column:1/-1}.dp-chess-board-wrap{max-width:660px;width:100%;margin:0 auto}}",
  "@media(max-width:520px){.dp-chess-wrap{padding:12px 10px 22px;gap:12px}.dp-chess-top{align-items:flex-start}.dp-chess-brand{font-size:14px}.dp-chess-tag{display:none}.dp-chess-btn{padding:9px 10px}.dp-chess-heading h2{font-size:21px}.dp-chess-layout{gap:11px}.dp-chess-board-wrap{padding:7px}.dp-chess-square{font-size:clamp(27px,9vw,48px)}.dp-chess-square .coord{font-size:8px;left:3px;top:3px}.dp-chess-side{grid-template-columns:1fr}.dp-chess-side .dp-chess-card:first-child{grid-column:auto}}"
].join("\n");

function addStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = CSS;
  document.head.append(style);
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function pairRound(entrants) {
  const list = entrants.slice();
  const winners = [];
  if (list.length % 2 === 1) winners.push(list.pop());
  const pairs = [];
  for (let i = 0; i < list.length; i += 2) pairs.push([list[i], list[i + 1]]);
  return { pairs, winners };
}

export default {
  id: "chess",
  name: "Chess",

  async start(context) {
    addStyles();

    const entrants = Array.isArray(context.players) ? context.players.slice() : [];
    if (entrants.length < 2 || entrants.length % 2 !== 0) {
      window.alert("Chess needs 2 players, or an even number of players for a tournament.");
      return;
    }

    const { pairs: firstPairs, winners: firstByes } = pairRound(entrants);
    let roundNumber = 1;
    let pairs = firstPairs;
    let roundWinners = firstByes;
    let pairIndex = 0;
    let chess = new Chess();
    let selected = null;
    let pendingPromotion = null;
    let matchResult = null;
    let champion = null;
    let gameClosed = false;
    let resolveGame;

    const overlay = element("div", "dp-chess-overlay");
    overlay.innerHTML =
      '<div class="dp-chess-wrap">' +
        '<div class="dp-chess-top">' +
          '<div class="dp-chess-brand">DOMPIC <span>PARTY</span> <span style="color:#a99fb3;font-weight:600">/ CHESS</span></div>' +
          '<div class="dp-chess-top-right"><span class="dp-chess-tag">Tournament game</span><button class="dp-chess-btn" data-action="exit">Return to lobby</button></div>' +
        '</div>' +
        '<div class="dp-chess-heading"><div><h2>Chess</h2><p data-role="match-label"></p></div><div class="dp-chess-tag" data-role="round-label"></div></div>' +
        '<div class="dp-chess-layout">' +
          '<section class="dp-chess-board-wrap"><div class="dp-chess-board" data-role="board" aria-label="Chess board"></div><div class="dp-chess-under"><span>White pieces start at the bottom</span><span data-role="move-number">Move 1</span></div></section>' +
          '<aside class="dp-chess-side">' +
            '<section class="dp-chess-card"><h3>Current match</h3><div class="dp-chess-status"><strong data-role="status">White to move</strong><span data-role="status-detail">Make your move on the board.</span></div><div class="dp-chess-turns"><div class="dp-chess-player" data-role="white-card"><small>White</small><b data-role="white-name"></b></div><div class="dp-chess-player" data-role="black-card"><small>Black</small><b data-role="black-name"></b></div></div><div data-role="promotion" class="dp-chess-promotion" hidden></div><div data-role="result"></div></section>' +
            '<section class="dp-chess-card"><h3>Move history</h3><div class="dp-chess-moves" data-role="moves"><div class="dp-chess-empty">No moves yet.</div></div></section>' +
            '<section class="dp-chess-card"><h3>Tournament</h3><div class="dp-chess-bracket" data-role="bracket"></div><div class="dp-chess-note" style="margin-top:10px">A Chess tournament awards 1 Lobby point to the overall winner. Drawn matches must be replayed.</div></section>' +
            '<section class="dp-chess-card"><h3>Match controls</h3><div class="dp-chess-actions"><button class="dp-chess-btn danger" data-action="resign">Resign current side</button><button class="dp-chess-btn" data-action="new">Restart match</button></div><p class="dp-chess-note" style="margin:10px 0 0">Local pass-and-play preview. Online move synchronization will be added with multiplayer.</p></section>' +
          '</aside>' +
        '</div>' +
      '</div>';

    document.body.append(overlay);

    const query = (selector) => overlay.querySelector(selector);
    const boardEl = query('[data-role="board"]');
    const statusEl = query('[data-role="status"]');
    const statusDetailEl = query('[data-role="status-detail"]');
    const resultEl = query('[data-role="result"]');
    const promotionEl = query('[data-role="promotion"]');
    const movesEl = query('[data-role="moves"]');
    const whiteCard = query('[data-role="white-card"]');
    const blackCard = query('[data-role="black-card"]');

    function currentPair() {
      return pairs[pairIndex] || null;
    }

    function closeGame() {
      if (gameClosed) return;
      gameClosed = true;
      document.removeEventListener("keydown", onKeyDown);
      overlay.remove();
      if (typeof context.returnToLobby === "function") context.returnToLobby();
      if (resolveGame) resolveGame();
    }

    function onKeyDown(event) {
      if (event.key === "Escape") closeGame();
    }

    function currentStatus() {
      if (matchResult) return matchResult.text;
      if (chess.isCheckmate()) return "Checkmate";
      if (chess.isStalemate()) return "Stalemate";
      if (chess.isThreefoldRepetition()) return "Threefold repetition";
      if (chess.isInsufficientMaterial()) return "Insufficient material";
      if (chess.isDrawByFiftyMoves()) return "50-move rule";
      return chess.turn() === "w" ? "White to move" : "Black to move";
    }

    function showResult(title, description, buttons) {
      resultEl.replaceChildren();
      const box = element("div", "dp-chess-result");
      box.append(element("strong", "", title));
      box.append(element("p", "", description));
      if (buttons && buttons.length) {
        const actions = element("div", "dp-chess-result-actions");
        buttons.forEach(function (item) {
          const button = element("button", "dp-chess-btn" + (item.primary ? " primary" : ""), item.label);
          button.type = "button";
          button.addEventListener("click", item.action);
          actions.append(button);
        });
        box.append(actions);
      }
      resultEl.append(box);
    }

    function startCurrentMatch() {
      chess = new Chess();
      selected = null;
      pendingPromotion = null;
      matchResult = null;
      render();
    }

    function finishMatch(winner, text, isDraw) {
      if (matchResult) return;
      selected = null;
      pendingPromotion = null;
      matchResult = { winner, text, isDraw: !!isDraw };
      render();
    }

    function endFromPosition() {
      if (chess.isCheckmate()) {
        const winnerColor = chess.turn() === "w" ? "b" : "w";
        const winner = winnerColor === "w" ? currentPair()[0] : currentPair()[1];
        finishMatch(winner, "Checkmate — " + winner.name + " wins this match.", false);
      } else if (chess.isStalemate()) {
        finishMatch(null, "Draw — stalemate. No legal moves remain.", true);
      } else if (chess.isDraw()) {
        let reason = "The game is a draw.";
        if (chess.isInsufficientMaterial()) reason = "Draw — insufficient material.";
        else if (chess.isDrawByFiftyMoves()) reason = "Draw — 50-move rule.";
        finishMatch(null, reason, true);
      }
    }

    function makeMove(from, to, promotion) {
      try {
        chess.move({ from, to, promotion: promotion || "q" });
        selected = null;
        pendingPromotion = null;
        endFromPosition();
        render();
      } catch (error) {
        selected = null;
        pendingPromotion = null;
        render();
      }
    }

    function chooseSquare(square) {
      if (matchResult || champion || pendingPromotion) return;
      const piece = chess.get(square);
      if (selected) {
        const choices = chess.moves({ square: selected, verbose: true }).filter(function (move) {
          return move.to === square;
        });
        if (choices.length) {
          const promotions = choices.filter(function (move) { return move.promotion; });
          if (promotions.length) {
            pendingPromotion = { from: selected, to: square, color: chess.turn() };
            selected = null;
            render();
            return;
          }
          makeMove(selected, square);
          return;
        }
      }
      if (piece && piece.color === chess.turn()) selected = square;
      else selected = null;
      render();
    }

    function renderBoard() {
      boardEl.replaceChildren();
      const rows = chess.board();
      const last = chess.history({ verbose: true }).slice(-1)[0] || null;
      const legalTargets = selected ? chess.moves({ square: selected, verbose: true }) : [];
      const targetMap = new Map(legalTargets.map(function (move) { return [move.to, move]; }));
      const checkedKing = chess.inCheck() ? chess.board().flat().find(function (piece) {
        return piece && piece.type === "k" && piece.color === chess.turn();
      }) : null;

      rows.forEach(function (row, rowIndex) {
        row.forEach(function (piece, colIndex) {
          const square = "abcdefgh"[colIndex] + String(8 - rowIndex);
          const isLight = (rowIndex + colIndex) % 2 === 0;
          const button = element("button", "dp-chess-square " + (isLight ? "light" : "dark"));
          button.type = "button";
          button.setAttribute("aria-label", square + (piece ? " " + piece.color + " " + piece.type : " empty"));
          if (piece) {
            button.classList.add(piece.color === "w" ? "white-piece" : "black-piece");
            button.textContent = PIECES[piece.color][piece.type];
          }
          if (square === selected) button.classList.add("selected");
          if (last && (square === last.from || square === last.to)) button.classList.add("last");
          if (checkedKing && piece && piece.type === "k" && piece.color === checkedKing.color) button.classList.add("check");

          if (colIndex === 0) button.append(element("span", "coord", String(8 - rowIndex)));
          else if (rowIndex === 7) button.append(element("span", "coord", "abcdefgh"[colIndex]));

          if (targetMap.has(square)) {
            const target = targetMap.get(square);
            button.append(element("span", piece ? "target-ring" : "target-dot"));
          }
          button.addEventListener("click", function () { chooseSquare(square); });
          boardEl.append(button);
        });
      });
    }

    function renderMoves() {
      movesEl.replaceChildren();
      const history = chess.history();
      if (!history.length) {
        movesEl.append(element("div", "dp-chess-empty", "No moves yet."));
        return;
      }
      for (let i = 0; i < history.length; i += 2) {
        const row = element("div", "dp-chess-move-row");
        row.append(element("span", "", String(Math.floor(i / 2) + 1) + "."));
        row.append(element("b", "", history[i]));
        row.append(element("b", "", history[i + 1] || "…"));
        movesEl.append(row);
      }
      movesEl.scrollTop = movesEl.scrollHeight;
    }

    function renderTournament() {
      const match = currentPair();
      query('[data-role="match-label"]').textContent = match
        ? "Round " + roundNumber + " · Match " + (pairIndex + 1) + " of " + pairs.length
        : "Tournament complete";
      query('[data-role="round-label"]').textContent = "Round " + roundNumber;
      const bracket = query('[data-role="bracket"]');
      bracket.replaceChildren();
      entrants.forEach(function (player, index) {
        const row = element("div", "dp-chess-bracket-row");
        row.append(element("span", "", (index + 1) + ". " + player.name));
        row.append(element("span", "", "In tournament"));
        bracket.append(row);
      });
      if (champion) {
        query('[data-role="round-label"]').textContent = "Champion";
        statusEl.textContent = champion.name + " wins!";
        statusDetailEl.textContent = "Tournament complete. +1 Lobby point awarded.";
      }
    }

    function render() {
      const match = currentPair();
      renderBoard();
      renderMoves();
      renderTournament();

      if (!match) {
        whiteCard.querySelector("b").textContent = "—";
        blackCard.querySelector("b").textContent = "—";
        whiteCard.classList.remove("active");
        blackCard.classList.remove("active");
        statusEl.textContent = champion ? champion.name + " wins!" : "Tournament complete";
        statusDetailEl.textContent = "Return to the lobby to choose another game.";
        promotionEl.hidden = true;
        resultEl.replaceChildren();
        showResult(
          champion ? "🏆 " + champion.name + " is the Chess champion!" : "Tournament complete",
          "The overall Chess winner receives 1 Lobby point.",
          [{ label: "Return to lobby", primary: true, action: closeGame }]
        );
        return;
      }

      const whitePlayer = match[0];
      const blackPlayer = match[1];
      query('[data-role="white-name"]').textContent = whitePlayer.name;
      query('[data-role="black-name"]').textContent = blackPlayer.name;
      whiteCard.classList.toggle("active", chess.turn() === "w" && !matchResult);
      blackCard.classList.toggle("active", chess.turn() === "b" && !matchResult);
      query('[data-role="move-number"]').textContent = "Move " + chess.moveNumber();

      const status = currentStatus();
      statusEl.textContent = status;
      statusDetailEl.textContent = chess.inCheck() && !matchResult
        ? "The king is in check. Make a move that gets out of check."
        : "White and Black take turns on this board.";

      promotionEl.replaceChildren();
      promotionEl.hidden = !pendingPromotion;
      if (pendingPromotion) {
        ["q", "r", "b", "n"].forEach(function (type) {
          const button = element("button", "", PIECES[pendingPromotion.color][type]);
          button.type = "button";
          button.setAttribute("aria-label", "Promote to " + type);
          button.addEventListener("click", function () {
            makeMove(pendingPromotion.from, pendingPromotion.to, type);
          });
          promotionEl.append(button);
        });
      }

      resultEl.replaceChildren();
      if (matchResult) {
        if (matchResult.isDraw) {
          showResult("Draw — rematch required", matchResult.text + " No one advances until the match has a winner.", [
            { label: "Rematch", primary: true, action: startCurrentMatch },
            { label: "Return to lobby", action: closeGame }
          ]);
        } else {
          const projectedWinners = roundWinners.length + 1;
          const isLastMatch = pairIndex === pairs.length - 1;
          const label = !isLastMatch ? "Next match" : (projectedWinners === 1 ? "Finish tournament" : "Next round");
          showResult(matchResult.winner.name + " wins!", matchResult.text + " The match winner advances.", [
            { label, primary: true, action: advanceTournament },
            { label: "Return to lobby", action: closeGame }
          ]);
        }
      } else if (chess.isThreefoldRepetition()) {
        showResult("Draw available", "The same position has occurred three times. A player may claim a draw.", [
          { label: "Claim draw", primary: true, action: function () { finishMatch(null, "Draw — threefold repetition claimed.", true); } }
        ]);
      }
    }

    function advanceTournament() {
      if (!matchResult || matchResult.isDraw || !matchResult.winner) return;
      roundWinners.push(matchResult.winner);
      pairIndex += 1;

      if (pairIndex < pairs.length) {
        startCurrentMatch();
        return;
      }

      if (roundWinners.length === 1) {
        champion = roundWinners[0];
        if (typeof context.reportRoundWinner === "function") context.reportRoundWinner(champion.id);
        pairs = [];
        pairIndex = 0;
        matchResult = null;
        render();
        return;
      }

      const next = pairRound(roundWinners);
      roundNumber += 1;
      pairs = next.pairs;
      roundWinners = next.winners;
      pairIndex = 0;
      if (!pairs.length && roundWinners.length === 1) {
        champion = roundWinners[0];
        if (typeof context.reportRoundWinner === "function") context.reportRoundWinner(champion.id);
        render();
        return;
      }
      startCurrentMatch();
    }

    overlay.addEventListener("click", function (event) {
      const action = event.target.closest("[data-action]");
      if (!action) return;
      const type = action.dataset.action;
      if (type === "exit") closeGame();
      if (type === "new") {
        if (window.confirm("Restart this Chess match? The current position will be lost.")) startCurrentMatch();
      }
      if (type === "resign" && !matchResult && !champion) {
        const winner = chess.turn() === "w" ? currentPair()[1] : currentPair()[0];
        finishMatch(winner, winner.name + " wins by resignation.", false);
      }
    });

    document.addEventListener("keydown", onKeyDown);
    render();

    return new Promise(function (resolve) {
      resolveGame = resolve;
    });
  }
};
