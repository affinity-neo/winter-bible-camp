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
    # Activity and absence layers use distinct areas of each date column.
    layers=page.locator(".day-column").first
    activity_rect=layers.locator(".activity-layer").bounding_box()
    absence_rect=layers.locator(".absence-layer").bounding_box()
    assert activity_rect["x"]+activity_rect["width"]<=absence_rect["x"]
    assert absence_rect["width"]>0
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
    assert page.locator(".meal-cell").count()==9
    assert page.get_by_role("heading",name="간식",exact=True).count()==3
    assert page.get_by_role("heading",name="활동별 상품",exact=True).count()==1
    assert page.get_by_role("heading",name="구매 목록 및 예산",exact=True).count()==1
    assert page.get_by_text("61,890원",exact=True).count()==1
    assert page.get_by_text("4단계 · 최상급 · 2문제",exact=True).count()==1
    assert page.locator('.purchase-row').count()==24
    assert page.locator('.purchase-row a[href^="https://www.coupang.com/"]').count()==7
    assert page.get_by_text("재고 있음 · 추가 구매 없음",exact=True).count()==17
    assert page.locator(".reward-activity").filter(has_text="성경 인물 빙고").count()==0
    assert page.locator(".daily-group").count()==3
    assert page.get_by_role("heading",name="식단 및 간식",exact=True).count()==1
    assert not page.get_by_text("웰컴팩",exact=True).count()
    assert not page.get_by_text("오늘의 간식팩",exact=True).count()
    assert page.get_by_text("문제당 1개 · 총 배분 수량",exact=True).count()==1
    assert "39문제" in page.locator(".reward-activity").filter(has_text="보물찾기").inner_text()
    assert page.get_by_role("heading",name="럭키볼 상품 매칭표",exact=True).count()==0
    assert "럭키볼" not in page.locator("main").inner_text()
    assert "총 106개 · 여분 4개" in page.locator("main").inner_text()
    normal=page.locator(".reward-row").filter(has_text="2단계 · 보통")
    assert "어피니티 유니버스 노트" in normal.inner_text()
    assert "특별 상품" not in normal.inner_text()
    assert "0.333" not in page.locator("main").inner_text()
    assert not page.get_by_text("쌀과자 제외",exact=False).count()
    assert page.locator(".allocation-label, .allocation-note, .allocation-cost").count()==0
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
    page.locator('#nav a[href="#meals"]').click()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    assert not errors,errors
    print("PASS: three menus, five staff, 34 schedule blocks, details, meals, read-only supplies and mobile layout")
    browser.close()
