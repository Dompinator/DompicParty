# Dompic Party game modules

Every actual game must have:
- One JavaScript game file inside this folder.
- One PNG image with the exact same base name.
- One entry in `catalog.json` pointing to both files.

## Example

```text
game/
├── catalog.json
├── chess.js
└── chess.png
```

For another game, add for example `dompic-wave.js` and `dompic-wave.png`, then add its metadata to `catalog.json`.

## Game interface

Each game module exports a default object with a `start(context)` function. The platform supplies:
- `context.lobby` and `context.players`
- `context.reportRoundWinner(playerId)` for the shared Lobby point system
- `context.returnToLobby()` to close the game and return to the room

Games should keep their own interface and styling inside their one JavaScript file. Do not edit the main menu just to add a game; the lobby's Discover panel reads `catalog.json`.

## Chess

- `chess.js` is the game implementation and `chess.png` is its matching thumbnail.
- Chess accepts two players or an even number of players for a winner-versus-winner tournament.
- The overall Chess tournament winner gets 1 Lobby point.
- The current implementation is local pass-and-play. Online move synchronization is a separate multiplayer-backend feature.
- Legal move generation and chess rules are provided by the pinned `chess.js` 1.4.0 browser ESM dependency (BSD-2-Clause).


## DompicWave

- `dompic-wave.js` is the frequency-guessing game module.
- Each player hears the same randomly selected tone, then takes a private turn adjusting the rotary dial and submitting a frequency guess.
- The target is selected from 100–1,000 Hz; the dial uses logarithmic spacing.
- Guesses remain hidden until all players have submitted.
- The closest guess wins the round and receives 1 Lobby point. If players tie for closest, each tied winner receives 1 point.
- The game uses the browser Web Audio API to play tones and does not require an external audio library.
- While a player presses and turns the frequency dial, a continuous sine tone plays and smoothly follows the selected frequency; it fades when the player releases the dial.
- The `dompic-wave.png` thumbnail has intentionally not been created yet, as requested. Add it before considering the matching-thumbnail requirement complete.
