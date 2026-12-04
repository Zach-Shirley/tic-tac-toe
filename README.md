# Tic-Tac-Toe

**Status: Finished (v1.0, December 2026).** Playable on desktop and phones, installable, plays offline.

A dark, neon-noir take on the classic: Classic 3×3 and **Ultimate** tic-tac-toe (nine boards in one). Play a bot at three levels or pass the screen to a friend.

**Play:** https://zach-shirley.github.io/tic-tac-toe/ · also in the [Foundry Arcade](https://foundry-arcade.vercel.app)

![Ultimate tic-tac-toe on a phone](docs/screenshot.png)

## Modes

- **Classic:** three in a row wins. Bot levels: *Easy* (wanders, sometimes takes a win), *Medium* (wins, blocks, centre and corners; a fork beats it), *Unbeatable* (full minimax; the best you can do is draw).
- **Ultimate:** where you play inside a small board decides which small board your opponent must play next. Win small boards, get three in a row on the big board. If you are sent to a board that is already claimed or full you may play anywhere. A full big board goes to whoever claimed more. Bot levels: Easy, Medium (2-ply), Hard (alpha-beta, iterative deepening, about 0.6 s per move).
- **Hot-seat:** two players, one screen, either mode.
- Choose to play X (first) or O (second). Undo steps back to your last move; your record per mode and bot level is saved on the device.

## Controls

- Touch or mouse: tap a square.
- Keyboard: arrow keys move between squares, Enter or Space plays, `1`–`9` plays a classic square, `U` undo, `R` restart.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5601
npm test
npm run build      # base "/"
BASE_PATH=/play/tic-tac-toe/ npm run build   # or: npx vite build --base=/play/tic-tac-toe/
```

On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `BASE_PATH`.

The build writes a service worker (`build/pwa-plugin.ts`) with relative URLs, so the same build works at `/` and under any sub-path such as `/play/tic-tac-toe/` (how the Foundry Arcade hub hosts it). Music and sound effects are synthesised in the browser with Web Audio: no audio files.

## Tech

Vite + TypeScript, no runtime dependencies. Game logic is pure (`src/engine.ts`) and covered by tests: rules, forced-board and free-choice logic, big-board wins, and bot strength (the unbeatable bot never loses to random play from either side).

## License

All rights reserved; source is public to read.
