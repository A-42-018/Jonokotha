# Prompt: make Jonokotha's mobile view look professional

(Copy everything below the line into Claude Code, opened in your Jonokotha folder.)

---

You are working on **Jonokotha** (জনকথা), a Bangla-first civic web app: Next.js 16 (App Router), React 19, Tailwind 4, Supabase. Your task is to fix the **mobile view: layout, alignment, spacing and sizing**, so it looks professional on real phones.

## Step 0: get the latest code first

1. Run `git status`. If there are uncommitted changes, stop and tell me; do not delete or overwrite them.
2. The project history was rewritten on 9 December 2026. If my copy is older than that, **do not run `git pull`** (it creates conflicts). Instead make a fresh clone of `git@github.com:A-42-018/Jonokotha.git` into a new folder, or ask me before resetting.
3. Otherwise: `git fetch origin` then `git switch main` and `git pull --ff-only`.
4. Confirm `git log --oneline -1` shows commit `c56c1c4` or newer.
5. Create your own branch: `git switch -c mobile-ui`.
6. Run `npm ci`.

## Step 1: read before changing

Read `CLAUDE.md` (the section for implementer accounts and the standing rules), `AGENTS.md` (this Next.js version has breaking changes: check the guide in `node_modules/next/dist/docs/` before framework-level changes), `src/app/globals.css`, `src/app/layout.tsx`, `src/components/ui/`, and `.claude/skills/check-a-page/SKILL.md`.

## Step 2: run the app

- Put the `.env` file I send you privately in the project folder as `.env.local`. **It points at the real database: do not submit, edit or delete real data.** Never print or commit keys.
- `npm run dev`, then open `http://localhost:3000`. Without a database you can use demo mode from `/demo`.
- For signed-in screens ask me for the demo login details. Do not write any password into a file that git tracks.

## Step 3: audit first, then fix

Check every page at **360×800, 375×812, 390×844, 414×896** and **768×1024**, in **Bangla and English**, **light and dark** theme, and with **large text (A+)** and **high contrast**. Also check landscape on one phone size.

Pages, most important first:
1. `/` , the header, the menus, the footer toolbar and the Dadu helper button
2. `/report` (all steps, the map, photo and voice controls, the review screen) and the receipt
3. `/login` (three doors), `/join/[token]`, `/me`, `/settings`, `/notifications`
4. `/issue/[ref]`, `/area`, `/ideas`, `/ideas/new`, `/ask`, `/consultations`, `/polls`, `/priorities`, `/commitments`, `/budget`
5. `/office`, `/office/issues` (queue, including the AI sort bar), `/office/[ref]`, `/office/agency`, `/admin` and `/admin/moderation`
6. `/help`, `/trust`, `/privacy`, `/notices`, `/gov`, `/results`, `/transparency`

First write a short list in `docs/mobile-audit.md`: page, screen width, what is wrong, a screenshot, and how you will fix it. Then fix it.

## What "professional" means here (acceptance checklist)

- **No sideways scrolling** on any page at 360 px. Nothing clipped, overlapping or hidden behind a fixed bar. (Check `document.documentElement.scrollWidth <= window.innerWidth`.)
- **Touch targets at least 44×44 px**, with space between neighbouring buttons.
- **Type:** body text at least 16 px (inputs at least 16 px so iPhones do not zoom), a clear heading scale, no one-word-per-line headings, long Bangla words and reference numbers wrap properly.
- **Spacing:** one consistent side margin (about 16 px) and one spacing scale; cards and sections line up on the same left and right edges.
- **Alignment:** icons centred with their labels, form labels above fields, full-width primary buttons, button rows that stack instead of squeezing.
- **Tables and queues** become readable cards or scroll inside their own box, never the whole page.
- **Fixed elements** (header, bottom navigation, Dadu button, toolbar, cookie or area pickers, sheets) never cover content or each other; respect `env(safe-area-inset-*)`; use `dvh` rather than `vh` for full-height panels.
- **Forms with the keyboard open:** the active field and the send button stay reachable.
- **Images and maps** keep their ratio and do not push the layout.
- Known spots to check: the desktop header at large text (fixed earlier, keep it working), a queue row's hover turning white in dark theme, and a reminder badge overlapping the date column.

## Rules

- Change **layout and styling only**. Do not change behaviour, routes, API calls, permissions, database migrations or feature switches.
- Reuse the existing design tokens, classes and `src/components/ui` components. No new UI library and no new colours.
- All user text comes from `src/lib/strings`, in Bangla and English.
- Keep desktop (1280 px) looking the same or better, and keep accessibility (focus order, labels, contrast).
- Commit small steps on `mobile-ui`, one area per commit. **No Claude co-author or attribution line in any commit message.** Never write competitor names in the repo.
- Do not push to `main`, merge or deploy. When finished, push only the branch `mobile-ui` after asking me.

## Definition of done

`npm run typecheck`, `npm run lint`, `npm test`, `npm run build` and `npm run check:bundle` all pass; every page in the list was looked at on the widths above; and your final report lists what you fixed with before and after screenshots, and what you could **not** check (for example a real iPhone or Android phone).
