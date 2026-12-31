# 脑洞价值话题场 / Value topic room

A public, bilingual discovery and contribution flow separate from the
mixed-signal ranking and personal discussion inbox. Home, navigation,
Explore and Playground can open the room without a home-feed prerequisite.

- `#topics?lens=goods|services|ideas` or `#topics` opens a category scope.
  Three lanes: pending actual independent estimates, revealed posts with at
  least two distinct anonymous comment identities observed in the current
  recent sample, and other revealed posts welcoming a new angle. These are
  not rankings by popularity or claims of unique verified humans.
- `GET /api/topics?lens=...` uses a single bounded SQL snapshot: the newest
  120 active posts in the selected scope plus the latest 360 nominally
  visible comment rows across the site over seven rolling UTC days. Filter
  hidden/inactive posts and children of hidden or mismatched roots. A new
  partial time index supports the global input. For each candidate, actual
  current valid bid count is bounded at five (future timestamps excluded),
  never cached post.votes. For revealed sources inspect at most the 20 most
  recent currently visible comment rows (visible roots or direct visible
  children of visible roots) from the last seven days, excluding future
  rows. Count 20+ means **at least** 20. Distinct author hashes are used only
  to test a boolean inside SQL; no identifiers, text, individual comments,
  creator editable responses, views, likes, asks, median, or bid amounts
  are returned. The bounded pools are explicitly not a complete census.
- Selection uses category diversity then recent visible comment activity for
  the multi-perspective lane and posting recency for the other lanes;
  up to three cards each, no fabricated activity or composite heat score.
  Pending cards have no discussion signals or structured monetary values,
  and obvious price-hint titles are excluded; a shared pending topic with
  such a title omits it. Creator-provided public text is not guaranteed
  spoiler-free. No synthetic content fills empty lanes.
- Each card opens `#topic=<public id>&prompt=<controlled id>&lens=...`.
  `GET /api/topics/post?id=...` rechecks active visibility and current
  reveal threshold independently of the board candidate pool. Recipients
  see the current state: pending opens the existing spoiler-free real
  estimate invitation, revealed opens the actual existing discussion form
  with a controlled category-matched question. Only an explicit action
  adds the question to an empty top-level comment draft; existing draft
  text or a reply target is preserved. The person edits and submits via
  existing identity, rate limits, verification and moderation. No automatic
  comments or false attribution. The prompt and category return scope are
  retained after publication; a return link reopens the current room.
- Copy generic room or individual topic invitation only on explicit action,
  using canonical public routes and fixed platform question copy, never
  creator title, comment, metric or amount. Individual copy rechecks live
  availability, current lane and category; changed/unavailable content
  requires a new read. No external send, no view/tracking/rate/identity
  side effect from topic reads, no local history or background polls.
- Both API routes are fail-closed in production catalog mode; no new data
  storage except a partial SQLite index. Legacy and local migrations,
  actual browser and moderation checks are covered. Existing discover
  trend and quality comment signals now use the same visible-root rule;
  recent trend activity excludes future bid/view/comment timestamps and
  out-of-window reactions to recent comments. Sandbox labels are explicit.
