"""Theme, navigation and private notes on the local sandbox Worker."""
import os
import sys
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

base = sys.argv[1].rstrip('/')
assert urlsplit(base).hostname == '127.0.0.1'

# These controls sit on solid surfaces. Walk through transparent containers.
contrast = """els => {
  function luminance(rgb) {
    const [r,g,b] = rgb.match(/[0-9.]+/g).slice(0,3).map(n => {
      const v = n / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return .2126*r + .7152*g + .0722*b;
  }
  const unreadable = [];
  for (const el of els) {
    if (!el.getClientRects().length) continue;
    let surface = el;
    while (surface && getComputedStyle(surface).backgroundColor === 'rgba(0, 0, 0, 0)')
      surface = surface.parentElement;
    if (!surface) throw new Error('No painted background');
    const style = getComputedStyle(el);
    const a = luminance(style.color), b = luminance(getComputedStyle(surface).backgroundColor);
    const ratio = (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
    const large = parseFloat(style.fontSize) >= (Number(style.fontWeight) >= 700 ? 18.67 : 24);
    if (ratio < (large ? 3 : 4.5)) unreadable.push([el.tagName, el.className, ratio]);
  }
  return unreadable;
}"""


def check(page, selector):
    expect(page.locator(selector).first).to_be_visible()
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.url
    assert page.evaluate("""() => {
        const canvas = getComputedStyle(document.documentElement).getPropertyValue('--w-canvas').trim();
        const rgb = 'rgb(' + canvas.slice(1).match(/../g).map(x=>parseInt(x,16)).join(', ') + ')';
        const bg = getComputedStyle(document.body).backgroundColor;
        return (bg === 'rgba(0, 0, 0, 0)' ? getComputedStyle(document.documentElement).backgroundColor : bg) === rgb;
    }"""), page.url
    failures = page.locator(selector + ', .skip-link, #sandbox-info, .atlas-primary [aria-current], '
                            '.worth-global .worth-word, .wq-actions button, .cn-shelf > summary').evaluate_all(contrast)
    assert not failures, (page.url, failures)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_EXECUTABLE'),
                                 args=['--no-sandbox', '--disable-dev-shm-usage'])
    for width, lang in [(320, 'zh-CN'), (390, 'zh-CN'), (768, 'zh-CN'), (1180, 'en')]:
        ctx = browser.new_context(viewport={'width': width, 'height': 844}, locale=lang, reduced_motion='reduce')
        errors, writes = [], []

        def gate(route):
            req = route.request
            if req.method not in ('HEAD', 'GET', 'OPTIONS') or urlsplit(req.url).hostname != '127.0.0.1':
                writes.append((req.method, req.url))
                route.abort()
            else:
                route.continue_()

        ctx.route('**/*', gate)
        page = ctx.new_page()
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        page.set_default_timeout(8000)
        app = base + '/?lang=' + lang
        page.goto(app + '#space')
        groups = page.locator('[data-space-group]')
        expect(groups).to_have_count(7)
        expect(page.locator('[data-space-group][open]')).to_have_count(0)
        check(page, '.personal-index > details[data-space-group] > summary')
        if width == 390:
            assert page.evaluate('document.documentElement.scrollHeight <= 1050')
        for section in groups.all():
            head = section.locator(':scope > summary')
            head.click()
            expect(section).to_have_attribute('open', '')
        expect(page.locator('#identity-center button').first).to_be_visible()
        check(page, '.personal-index > details[data-space-group] > summary')
        page.goto(app + '#contribute')
        check(page, '.worth-contribution-link')
        expect(page.locator('.worth-contribution-link')).to_have_count(3)
        page.locator('#atlas-toggle').click()
        check(page, '#atlas-panel [aria-current]')
        page.locator('#atlas-toggle').click()
        page.goto(app + '#valuation')
        check(page, '.hero h1')
        for path, title in [('/life/', 'h1'), ('/museum/', 'h1'),
                            ('/life/choose/coast', '.wq-title'), ('/life/check/tent-fit', '.sheet h1')]:
            page.goto(base + path + '?lang=' + lang)
            check(page, title)
        # A real local note is visible from both destinations. No private entry
        # should displace the day's question or appear in a collapsed summary.
        branch = page.locator('[data-branch]').nth(1)
        branch.locator('summary').click()
        branch.locator('[data-note-pick]').click()
        card = page.locator('[data-choice-note=guide]')
        card.locator('[data-pick=no]').click()
        card.locator('[data-note-save]').click()
        expect(card.locator('[data-note-review]')).to_be_visible()
        page.goto(app + '#space')
        shelf = page.locator('[data-note-shelf]')
        check(page, '.cn-shelf > summary')
        expect(shelf.locator('[data-note-entry]')).to_have_count(0)
        shelf.locator(':scope > summary').click()
        expect(shelf.locator('[data-note-entry=guide]')).to_be_visible()
        page.goto(app + '#home')
        check(page, '.cn-shelf > summary')
        expect(page.locator('.worth-lead')).to_be_visible()
        assert shelf.evaluate('s=>s.getBoundingClientRect().top >= document.querySelector(".worth-lead").getBoundingClientRect().bottom')
        assert not errors and not writes, (width, errors, writes)
        ctx.close()
    browser.close()
    print('PASS shared surfaces, contrast, compact personal controls and local choice-note return at 320/390/768/1180px')
