# Project memory

## Product intent & audience

- Table Tennis Scorer: mobile-only courtside scoring app (single matches first; team matches and round robins are defined in `.bolt/prompt` but deferred in the current build scope).
- Users score live at the table; likely players/casual referees needing fast, large-target controls.
- Fully offline, no accounts, no server, no analytics; installable PWA. Data lives only on-device (IndexedDB behind a repository layer).
- Build order agreed: pure scoring engine + unit tests before any UI.

## Brand personality & voice

- Inferred: utilitarian, trustworthy, calm under pressure — a scoreboard, not a social app.
- Voice for in-app copy: short, instructional, non-chatty (e.g. confirmations for destructive actions only).

## Visual design & UX direction

- Mobile-first, comfortable at 360 px wide; must work in portrait and landscape.
- Follows system light/dark automatically; no manual theme toggle planned.
- Live scoring screen: large touch-friendly point buttons per side; prominent score, games won, current server (and receiver in doubles), current end.
- Undo always reachable; forfeit and deletes require in-app confirmation dialogs (never `alert`/`confirm`/`prompt`).
- Finished matches read-only; saved matches listed on home screen.

## Decisions, constraints & rationale

- Scoring logic is pure, unit-tested functions, fully separated from UI; score, server, ends, and winner are always derived from the point log — never stored.
- Match storage = settings (singles/doubles, names, best of 3/5/7, first server/receiver, forfeit side) + point-by-point log + per-game doubles server choice.
- Doubles server choice for a new game is asked at 0-0; defaults to previous game's first receiver; stored per game.
- Undo removes one point at a time across game boundaries.
- After the first point, everything locks except names and the new-game doubles server choice.
- No CDN/network dependencies (supports offline + no external assets).
- Workspace was essentially empty at planning time — this is a from-scratch build. A build-environment suggestion of a cloud database was rejected in favour of the no-server brief.
- Assumptions adopted unless overridden: forfeit is final once confirmed (match can still be deleted); no rematch/copy-settings feature; finished matches are read-only.

## Open questions & assumptions

- Scope confirmation pending: current build is single matches only; team matches and round robins to come later (rules for them exist in `.bolt/prompt`).
- Forfeit undoability: assumed final once confirmed — not yet confirmed by user.
- Rematch shortcut after match end: assumed not wanted — not yet confirmed by user.
- Test coverage agreed for engine: deuce/win-by-2 with no cap, 10-10 service rotation, doubles rotation across two games for each server choice, deciding-game end change at 5 (incl. doubles receiver switch), undo within and across a game boundary.