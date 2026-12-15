# Jonokotha: instructions for AI coding agents

Jonokotha (জনকথা) is a Bangla-first PWA where citizens in Bangladesh report local problems to their MP. An AI intake agent drafts the report, the citizen reviews and sends it, and the MP's office gets a triaged queue with an AI copilot.

**People decide, AI assists.** No AI output may change a case, contact an agency or reach a citizen without a person approving it.

## Stack and layout

- One Next.js 16 app (App Router, `src/proxy.ts` instead of middleware, React 19, Tailwind 4) on Supabase (Postgres with RLS, Auth, Storage), deployed on Vercel.
- `src/app`: pages and `api/v1/**` routes. `src/components`: UI. `src/lib`: services, AI in `lib/ai`, strings in `lib/strings`.
- `supabase/migrations`: SQL migrations. `tests/`: unit, db, rls, api, ai and e2e. `scripts/`: tooling. `docs/`: documentation, indexed in `docs/README.md`. `specs/`: feature specs.
- `AGENTS.md` warns that this Next.js version has breaking changes. Read the matching guide in `node_modules/next/dist/docs/` before changing framework-level code.

## Rules

- **The database decides.** Route handlers hold no business logic. Services call RLS-protected tables or audited SQL functions. Every `/api/v1` route goes through `run()` in `src/lib/api.ts`.
- Never edit an existing SQL migration; add a new one. `npm run lint:migrations` checks them.
- Do not put secrets, passwords, API keys or personal data in the code, docs, tests or commit messages. Use placeholders like those in `.env.example`.
- Bangla and English strings live together in `src/lib/strings`; keep both in step.
- Make honest statements in docs: say what is built, what is partial and what has not been measured.

## Checks (from the project root)

Run `npm ci` first (`npm ci --ignore-scripts` is enough for static checks).

- `npm run typecheck`, `npm run lint`, `npm test`
- `npm run build`, then `npm run check:bundle`
- `npm run eval`, then `npm run eval:gate`
- `npm run lint:migrations`
- `npm run test:db` runs the database, RLS and API suites and needs Docker and a local Supabase. Playwright e2e needs a browser.
