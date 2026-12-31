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
    assert page.locator(".event").count()==38
    assert page.locator(".day-head").count()==3
    assert page.locator(".sidebar").count()==0
    # Both layers occupy the same date column, rather than reserving an absence strip.
    layers=page.locator(".day-column").first
    assert layers.locator(".activity-layer").bounding_box()==layers.locator(".absence-layer").bounding_box()
    before=page.locator(".event").evaluate_all("(els)=>els.map(e=> e.getAttribute('style'))")
    for day in page.locator(".day-column").all():
        rects=day.locator(".event, .absence-band").evaluate_all("(els)=>els.map(e=>{let r=e.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom]})")
        for i,a in enumerate(rects):
            for b in rects[i+1:]:
                assert min(a[2],b[2])-max(a[0],b[0])<=1 or min(a[3],b[3])-max(a[1],b[1])<=1
    count=page.locator(".event").count()
    page.locator("[data-absence]").first.uncheck()
    assert page.locator(".event").count()==count
    assert before==page.locator(".event").evaluate_all("(els)=>els.map(e=> e.getAttribute('style'))")
    page.locator(".event").first.click()
    assert page.locator("dialog").is_visible()
    assert page.locator("#detail-title").inner_text()
    page.keyboard.press("Escape")
    page.locator('#nav a[href="#meals"]').click()
    assert page.locator(".meal-day").count()==3
    assert page.locator(".meal-cell").count()==6
    page.locator(".meal-cell").first.click()
    assert not page.locator("dialog").is_visible()
    assert "메뉴" in page.locator(".meal-cell").first.inner_text()
    assert page.locator(".meal-cell button, .meal-cell[data-activity]").count()==0
    page.locator('#nav a[href="#supplies"]').click()
    assert page.get_by_text("전체 체크리스트",exact=True).count()==1
    assert page.locator('main input[type="checkbox"]').count()==0
    page.locator(".activity-supplies summary").filter(has_text="빙고 달리기").click()
    assert page.get_by_text("팀별 색상이 구분되는 빙고용 소품 준비", exact=True).is_visible()
    page.set_viewport_size({"width":375,"height":812})
    page.locator('#nav a[href="#schedule"]').click()
    page.locator('[data-select-day="2027-01-13"]').click()
    assert page.locator(".day-column.selected").count()==1
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    assert page.locator("#nav a").count()==3
    assert not errors,errors
    print("PASS: three menus, five staff, 38 schedule blocks, details, meals, read-only supplies and mobile layout")
    browser.close()
