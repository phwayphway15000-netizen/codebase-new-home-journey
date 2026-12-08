# scripts/vercel

- Self-hosting targets are opt-in through a build switch and their own scripts; the default build, its script and the Lovable-managed files stay untouched, and environment contracts list names only with checks that never print values. Why: preparing an external host must not change or leak anything from the published Lovable app.
