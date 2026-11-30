# Hooks

Three Kiro agent hooks, one JSON file each (`*.kiro.hook`). Kiro has no git "before commit" event, so the
compliance hook is a manual trigger; CI (`.github/workflows/ci.yml`) runs the same script on every push and PR.

- `validate-lens-pack.kiro.hook`: on save of `lenses/**/lens.json`, runs the lens validator tests in `web/src/lens`.
- `typecheck-web.kiro.hook`: on save of a `.ts`/`.tsx` file in `web/src`, runs `tsc -b --noEmit`.
- `compliance-check.kiro.hook`: manual, runs `node scripts/compliance-check.mjs`.

If Kiro's hook panel shows a different schema when the lead opens these, recreate them from the panel with the
same trigger and command and keep these files' names.
