# AGENTS.md

World Cup tracker: Bun + TypeScript CLI that pulls football data (FIFA, FotMob, ge.globo RSS), computes predictions and standings, renders cards and charts, and sends updates to Telegram. Docs in pt-BR. The 2026 cup is over: the project is its archive and the base for 2030, so check what a change does with no live match.

## Stack

- Bun, TypeScript (`tsconfig.json`, `bun.lock`). Tests with `bun test`.
- Telegram delivery and an optional LiteLLM endpoint (env vars below).
- Docker image (`Dockerfile`) built by the reusable workflow in `juninmd/base-actions`.

## Commands

```bash
bun install
bun test                       # tests/*.test.ts
bunx tsc --noEmit              # typecheck
bun run src/cli.ts menu [YYYY-MM-DD]        # daily menu (sends to Telegram)
bun run src/cli.ts track                    # live polling loop, minute by minute
bun run src/cli.ts homologate full          # FIFA data contract (see HOMOLOGATION.md)
bun run src/cli.ts homologate telegram-dry-run   # Telegram formatting, no real send
```

`bun run src/cli.ts --help` lists every command. Without `--send` a report only prints; `menu`, `track` and `details` always send.

Release gate: `HOMOLOGATION.md` lists the gate in order: `bunx tsc --noEmit`, `bun test`, `homologate full`, `homologate telegram-dry-run`. CI (`validate.yml`) runs the reusable validation from `juninmd/base-actions`.

## Structure

- `src/cli.ts`: command dispatch. `src/config.ts`, `src/paths.ts`, `src/types.ts`: shared setup.
- Data sources: `sportsdb.ts` (the FIFA API client, despite its name), `fotmob.ts`, `news.ts`, `leagues.ts`.
- Model: `elo.ts`, `predict.ts`, `simulate.ts`, `champion.ts`, `tournament.ts`, `injuries.ts`, `cycle.ts`, `metrics.ts`.
- Reports, one file per command (load, `fmt...`, `post...`): `scorers.ts`, `cards.ts`, `penalties.ts`, `upsets.ts`, `teamperformance.ts`, `brazil.ts`, `selecao.ts`, `cycle2030.ts` and others. The README has the whole map.
- Orchestration and delivery: `engine.ts` (menu, live loop, replay), `format.ts`, `charts.ts` (QuickChart), `telegram.ts`.
- Persistence and state: `db.ts`, `state.ts`, `operations.ts`.
- Validation: `homologation.ts`. Tests: `tests/`.
- `REFERENCES.md`: reference material for the data.

## Conventions

- Tests live in `tests/`, named after the module they cover. They need no network, but share `data/wc.db`: a local run of `status` or `track` with FIFA failing can break `operations.test.ts`. Delete `data/wc.db` if that happens.
- A new report prints without `--send`, exits 1 on bad usage, and enters `USAGE` in `src/cli.ts` and the README list.
- Docs are in pt-BR (`README.md`, `HOMOLOGATION.md`). Code identifiers are in English.

## Gotchas

- Env var names (values never in the repo; `.env.example` lists them): `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `POLL_INTERVAL_SEC`, `LIVE_POLL_INTERVAL_SEC`, `LITELLM_BASE_URL`, `LITELLM_API_KEY`, `LITELLM_MODEL`.
- `homologate telegram-dry-run` checks Telegram formatting without sending.
- Do not release without the full gate in `HOMOLOGATION.md`.
