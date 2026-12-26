# 眼力海报 / Local visual sharing

An explicit, lightweight browser-only poster studio is integrated into the
home ticket, Playground, individual practice, friend duel, and independent
estimate invitation dialog. The original price-tag mascot and fixed,
bilingual editorial copy are rendered on a 1080×1440 Canvas, then exported as
PNG only on an explicit request. The QR library loads lazily; no CDN, external
images, web font, server render, upload, persistent image history, tracking,
leaderboard, rewards or automatic sharing. Each card has accessible text,
an exact public link and a download fallback when native file sharing is
unavailable. The native chooser is invoked only by an explicit action; user
controls the recipient.

- Public challenge cards are intentionally spoiler-free: no listing text,
  images, asking/middle prices, or guesses. The URL is freshly constructed
  from the current origin, language and an exact public route. A duel poster
  only opens a **fresh same-clue challenge**, never a private current room.
  An actual independent estimate invitation is clearly labeled separately
  from practice; in sandbox it is explicitly test data.
- A completed solo practice or participating browser's completed duel offers
  a second, explicitly opt-in anonymous recap mode. Only the person's own
  coarse band of rounded absolute relative difference from the early crowd
  median (0–5%, 6–15%, 16–35%, 36%+) and playful fixed copy appear. No original
  guess, precise score, median, other participant's band/outcome, name, title,
  session ID or control credential is ever passed to the PNG model.
  Solo guesses stay in the tab; the duel's existing scoped HttpOnly cookie
  is used only by the existing participant-state GET. No certification,
  correct price, actual transaction, or authenticated win is implied.
- Generation checks the current source before and after rendering. Save,
  copy and system share recheck live scope; changed/removed public evidence,
  revoked or expired duel, changed reference or network failure removes the
  stale preview. Real invitation generation/export also compares the public
  evidence version. A snapshot already downloaded cannot be recalled; the
  printed generation time (device clock, UTC+8) and warning ask recipients
  to check the live URL. Public QR links themselves contain no private
  participation tokens. No additional D1/R2 tables or Worker routes.
- Preset isolated demo links preserve the explicit demo scope. All sandbox
  images carry a prominent non-market test label even outside the web app.
- QR encoder: qrcode-generator@1.4.4 (MIT; bundled locally with attribution in
  public/vendor/QR-LICENSE.txt; exact archive SHA listed there). ASCII URL
  data and error-correction M, at least four-module white quiet zone,
  integer pixel modules, no logos on the QR. Original artwork is site-owned
  native SVG, not a third-party image. Independent local PNG QA optionally
  decodes the full QR with zxing-cpp 2.3.0, test-only, not bundled or a CI
  runtime dependency. The browser also verifies pixel dimensions, file size,
  exact route parameters, reduced-motion and mobile/desktop interaction.
