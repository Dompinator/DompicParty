# Dompic Party game modules

This folder contains the separate game modules and the game discovery catalogue.

## Structure

- `catalog.json` describes which games appear in the lobby's Discover panel.
- Each game implementation is one JavaScript file in this folder, such as `chess.js`, `dompic-wave.js`, or `imposter.js`.
- The website reads `catalog.json` at runtime, so adding a game does not require editing the root `index.html`.
- Add the game's metadata to `catalog.json` and create its matching JavaScript file.
- Every game will use the shared Dompic Party interface for player identities, round results, Lobby points, and returning to the lobby.
- The main menu stays in the root `index.html`; game selection happens inside a lobby.

## Lobby points

- Chess, DompicWave, and DompicFrequency: each round winner earns 1 Lobby point.
- DompicTower and Imposter: no Lobby points.
