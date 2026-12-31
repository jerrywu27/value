# 价值游乐场 / Playground
Worther's entry surface connects three independent flows: voluntary solo price
practice, friendly practice-only duels, and actual community estimation.
The visual ticket and eye-shaped price tag mark are original vector and CSS
assets, with finite entrance motion and prefers-reduced-motion support. All
controls work by keyboard and at narrow viewport widths. No external image,
font, media library or game framework is loaded.

- `#playground`, main navigation, home ticket and discovery entry; old solo,
  duel, discovery, publish and detail links remain intact. Shared links contain
  only the public Playground route/language, not a round, answer, or private
  records. The person copies/sends them manually.
- `GET /api/practice/lineup` selects the same at-most-three eligible practice
  rounds from one snapshot as the current practice deck (UTC+8 day, recent
  120 bounded candidates, actual five-identity threshold with completed fifth
  bid second, unchanged first-estimate context, active public state, obvious
  price-hint filter). IDs and only public clue title/category/currency/context
  are returned, never bids, prices, identities, image keys or private notes.
  There is no guarantee that a creator's public prose is forever spoiler-free.
  Selection may change as eligible content changes. Direct practice and duel
  links revalidate the source; hidden or changed evidence is not displayed.
  No credentials, views, bid, event, rate-limit or tracking writes in this API.
- A separate `/api/community?mode=waiting&category=` read uses the existing
  identity-aware eligible listing selection. The small real-contribution
  section shows actual pending posts, their current estimate counts and links
  to the ordinary detail flow, never submits a bid itself. Its request and
  failure state are independent of practice. No synthetic fallback.
- Local solo history reuses `value_price_practice_done_v1` (last 60 round IDs).
  Only a server-confirmed participant's duel ID and expiry are saved as a
  local convenience shortcut, max six per ordinary/simulation namespace,
  no names, clues, amounts, role, results, or control credentials. Expired
  shortcuts are discarded; opening a shortcut checks the actual per-duel
  HttpOnly cookie and current server state. There is no automatic duel status
  probing from the Playground. A visitor or unavailable duel removes its
  shortcut. Individual shortcut removal and clear-all only clear browser
  convenience records, not server duel state. Explicit withdrawal remains
  available via the original duel. Simulation keys are separate and visible
  only in sandbox. No streaks, rewards, ranking, countdown or automated sharing.
- No migration; regular public lineup and UI remain fail-closed in release
  catalog mode; existing isolated preset demo endpoints have no lineup route
  and never fill the ordinary lineup. Only explicitly labeled sandbox demo
  links are offered.

The current lineup precedes generic invitation tools. The generic share and poster are still reachable in the existing playground under **Invite a friend (no answers)**; result-specific posters still appear only after a completed result on the actual practice/duel page. If the regular sandbox lineup is empty, the separately marked simulated practice panel is moved next to it, never mixed into real results. No share, image export or game is started automatically.
