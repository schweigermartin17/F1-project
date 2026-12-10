# 027 – Tasks

- [x] T1 All-day events in the agenda; registry
- [x] T2 Football: loaders, helpers with tests, summary, page
- [x] T3 Ski jumping: parser with tests, loader, summary, page
- [x] T4 Hub address in the navigation, watchdog checks the hub
- [x] T5 Screenshots, deploy

## Outcome

- Live at https://sport.schweiger.business (`/football`, `/skispringen`); the Vercel address keeps working.
- The agenda mixes football, Bundesliga and ski jumping; Formula 1 joins once a 2027 calendar exists.
- ECR: a lifecycle rule now keeps the two most recently pushed images (set by hand on the CDK bootstrap
  repository on 2026-12-10; a new `cdk bootstrap` would reset it).
- Not checked: a running NFL game, the playoffs view, a real phone.
