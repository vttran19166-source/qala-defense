# Qal'a Defense: project instructions

Halal 2D tower defence (Lucky Defense style) that runs in the browser on phones and desktops.
Read `docs/ARCHITECTURE.md` before larger changes, and `docs/ROADMAP.md` for what comes next.

## Content rules (always)
- No eyes on any character, no horns, no angels, nothing devilish, no music. Sound effects only.
- Illustrated 2D only (PixiJS). No 3D engine.
- 5 battles a day; upgrades are required to progress, and they are slow on purpose (the grind).

## Commands
- `npm run dev`: Vite dev server (game only, team play falls back to claude.ai rooms)
- `npm test`: Vitest unit tests (rules, balance golden test)
- `npm run test:e2e`: Playwright against the local Cloudflare server (`CHROME_PATH` for a system Chrome)
- `npm run typecheck`: TypeScript for the client and the server
- `npm run server`: build + run the Worker locally (`wrangler dev`, http://127.0.0.1:8787)
- `npm run deploy`: build + `wrangler deploy` (or push to GitHub with Cloudflare Workers Builds)

## Rules for changes
- Balance is protected by `tests/unit/golden.test.ts`. If it fails you changed combat or economy.
  Only update `GOLDEN` when the change is intended, and say so.
- `src/core` is pure logic: no DOM, no drawing, no `window`. It must keep running in Node.
- New characters: `defineUnit({...})` in `src/core/data.ts`; new ultimates or tap skills: `EXT.ults` / `EXT.acts`.
- Rules live in `src/core/systems/*`; a system reaches another only through the context `X` (see `context.ts`).
- Never ignore errors silently: log them (the error monitor in `src/debug/errors.ts` shows them).
- Do not deploy if `npm run typecheck`, `npm test` or `npm run test:e2e` fails.
- Ask before major architectural changes. Move legacy files into modules one at a time,
  keeping the game playable and all tests green after each step.
- No paid services or new dependencies without a reason written in `docs/ARCHITECTURE.md`.
- Scenario AI is not used. Art goes through the asset manifest so any image source can be plugged in later.
