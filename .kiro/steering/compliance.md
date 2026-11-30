---
inclusion: always
---
# Compliance (contest rules, kiroween.devpost.com/rules)

- **No third-party trademarks** in code, UI, comments, lens files, lens art or the demo video. The name of the
  resurrected app appears only in README.md (what it resurrects, Not affiliated) and NOTICE.md (upstream repo
  name). In the video say "a discontinued desktop webcam-lens app".
- **All lens art is original.** No copied images, logos, characters or screenshots of the old app.
- **Disclose upstream.** Libraries and the community catalog server whose route layout we follow are credited in
  NOTICE.md and README.md. No upstream code is copied; if that changes, add its copyright line to LICENSE/NOTICE.
- **No secrets** in the repo. No API keys are needed. Config goes in `.env` (gitignored).
- **Video stays local.** Camera frames are processed in the browser and never sent to the server.
- **.kiro is committed** and never listed in any .gitignore.
- **Check:** run `node scripts/compliance-check.mjs` (hook: compliance-check) before every commit; CI runs it too.
- **Honesty:** never claim Kiro generated work it did not. Log real Kiro use in docs/kiro-notes.md.
