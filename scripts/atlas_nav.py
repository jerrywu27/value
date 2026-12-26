"""Browser helpers: exercise the visible canonical destination, opening the real directory when required."""
def nav_to(page,key):
 btn=page.locator('nav [data-page="'+key+'"]')
 if not btn.is_visible():page.locator("#atlas-toggle").click()
 btn.click()
async def nav_to_async(page,key):
 btn=page.locator('nav [data-page="'+key+'"]')
 if not await btn.is_visible():await page.locator("#atlas-toggle").click()
 await btn.click()
