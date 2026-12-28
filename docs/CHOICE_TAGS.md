# Interests and priorities on Worther
A tag answers “what do I care about in this choice?”, not “what kind of person is this?”. There is no new channel or ranking.

* **Reader:** Choose up to three shortcuts, explicitly save in this browser, follow one at a time or clear. No preference profile, automatic inference or cross-device sync. Opening a link sends only its single public tag. Someone with access to this browser can see saved choices.
* **Author:** On a real question, firsthand note, reply or valuation post, choose up to three optional public tags. These describe that entry, not the author. Old records are not tagged retroactively. Edit or clear tags on your active price-post detail or the lifestyle page's own entries. Topic, category and evidence remain distinct from tags.
* **Public creator:** Separately choose tags only after deliberately publishing the existing creator profile. A profile tag is not an endorsement or reputation level. It does not attribute anonymous lifestyle entries or estimators to the creator. Hiding the profile drops the public tags; reopening does not restore them.

A link accepts one of 12 bilingual keys, e.g. `/?lang=zh-CN&tag=repair#home`. Results are exact and current, up to eight latest markings in each content family. A blind listing omits its original title and price; it leads to a blind invitation. Empty is distinct from temporarily unavailable. The first release does not allow arbitrary text tags, bulk historical backfill, public personal follow lists, a popularity chart or searchable tag combinations.

## Validation
`npm run check` and `npm run test:acceptance`. Additionally use `RUN_TAG_BROWSER=1 CHROMIUM_EXECUTABLE=<local chromium> node scripts/local-acceptance.mjs` for the tag journey on 320px/390px Chinese and English desktop against disposable SQLite/D1/R2. Fixed cloud preview reads only: `python3 scripts/choice-tags-browser.py <isolated SHA preview origin>`. No cloud account or provider-specific package added. The limited pre-launch package-free catalog does not enable the general tag endpoints or mutations. This is not a production release or user-retention study.
