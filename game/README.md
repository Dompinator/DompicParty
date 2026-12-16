# Dompic Party game modules

This folder is reserved for the individual game implementations.

## Structure

- Keep the entire website shell and main menu in the root `index.html`.
- Each game will be one standalone JavaScript file in this folder.
- Use clear, lowercase file names, for example `chess.js`, `dompic-wave.js`, or `imposter.js`.
- Games will use a shared Dompic Party interface for player identities, round results, Lobby points, and returning to the lobby.
- Do not put the game library on the main menu. Game selection belongs inside a lobby.

The shared game loader and game interface will be added before the first playable game. The goal is to add future game files without having to rewrite `index.html`.
