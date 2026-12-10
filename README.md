# Qal'a Defense

Browser tower defence game (TypeScript, Vite, PixiJS 8) with a Cloudflare Worker for team play.
See `CLAUDE.md` for commands and rules, `docs/` for architecture and roadmap.

## Put it online (free)
From a computer: `npm install`, `npx wrangler login`, `npm run deploy`.
From a phone: upload this folder to a GitHub repository, then in Cloudflare:
Workers & Pages -> Create -> Import a repository -> pick it. Build command `npm run build`,
deploy command `npx wrangler deploy`. Every push redeploys.
