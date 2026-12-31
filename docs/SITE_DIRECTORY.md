# 站内地图 / Site directory

The header keeps four primary destinations visible: home, explore, playground and publish. The site directory groups all 12 public/private workspace entry points under getting started, play & talk, research and personal activity. Search matches fixed bilingual route labels/aliases only. It makes no requests, retains no search terms and never searches private data. The menu uses a native disclosure; canonical destinations still work if the enhancement fails.

Open by touch, click or keyboard. The enhanced search receives focus; Enter follows a unique match, Escape closes and returns focus, Tab may leave, and choosing a destination focuses the main landmark without changing history twice. The skip link preserves the current deep-link hash. Locale changes replace rather than append a history entry, retaining route parameters and state. The currently visited section is identified inside the directory. An indicator reflects whether existing unread badges already show an update, never a fabricated combined number; the local compare shortlist is not an unread signal. Catalog-mode buttons stay subject to the existing permissions; indexing/aliases never make a blocked destination available.

Controlled Chromium measurements on the same disposable preview content, 850px tall, before vs after (CSS pixels):
- 320px Chinese: header 167 → 94; first flip choice y=620 → 547.
- 390px Chinese: header 167 → 94; first flip choice y=557 → 484.
- 768px English: header 163 → 53; first flip choice y=571 → 461.
- 1180px English: header 61 → 53; first flip choice y=593 → 585.
No tested width had horizontal page overflow. These are layout observations, not first-paint timing or evidence of real-user growth. Run `RUN_BROWSER=1 CHROMIUM_EXECUTABLE=/path/to/chromium npm run test:acceptance` for actual cross-route and accessibility checks.
