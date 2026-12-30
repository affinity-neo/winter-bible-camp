"""Optional browser integration test. Requires Python Playwright and Chromium."""
import os
from playwright.sync_api import sync_playwright
url=os.environ.get("CAMP_TEST_URL","http://localhost:8765/winter-bible-camp/")
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH","/usr/bin/chromium"),args=["--no-sandbox"])
    page=browser.new_page(viewport={"width":1440,"height":1000})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.on("console",lambda m:errors.append(m.text) if m.type=="error" else None)
    page.goto(url)
    page.locator(".calendar").wait_for()
    assert page.locator("#nav a").count()==3
    assert page.locator(".staff-toggle").count()==5
    assert page.locator(".event").count()==34
    assert page.locator(".day-head").count()==3
    assert page.locator(".sidebar").count()==0
    count=page.locator(".event").count()
    page.locator("[data-absence]").first.uncheck()
    assert page.locator(".event").count()==count
    page.locator(".event").first.click()
    assert page.locator("dialog").is_visible()
    assert page.locator("#detail-title").inner_text()
    page.keyboard.press("Escape")
    page.locator('#nav a[href="#meals"]').click()
    assert page.locator(".meal-day").count()==3
    assert page.locator(".meal-cell").count()==6
    page.locator(".meal-cell").first.click()
    assert page.locator("dialog").is_visible()
    assert "메뉴" in page.locator("dialog").inner_text()
    assert not any(x in page.locator("dialog").inner_text() for x in ["조리", "배식", "정리"])
    page.keyboard.press("Escape")
    page.locator('#nav a[href="#supplies"]').click()
    assert page.get_by_text("전체 체크리스트",exact=True).count()==1
    assert page.locator('main input[type="checkbox"]').count()==0
    page.locator(".activity-supplies summary").filter(has_text="인간 틱택토").click()
    assert page.get_by_text("O/X 표시 소품", exact=True).is_visible()
    page.set_viewport_size({"width":375,"height":812})
    page.locator('#nav a[href="#schedule"]').click()
    page.locator('[data-select-day="2027-01-13"]').click()
    assert page.locator(".day-column.selected").count()==1
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    assert page.locator("#nav a").count()==3
    assert not errors,errors
    print("PASS: three menus, five staff, 34 schedule blocks, details, meals, read-only supplies and mobile layout")
    browser.close()
