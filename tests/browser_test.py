"""Optional browser integration test. Requires Python Playwright + Chromium.
Run with server root set to parent of project directory, see README.
"""
import json, subprocess, sys, os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
url=os.environ.get('CAMP_TEST_URL','http://localhost:8765/winter-bible-camp/')
fixture=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {load} from './tests/load.js';import {fixture} from './tests/fixture.js';console.log(JSON.stringify(fixture(load())))"],cwd=root))
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000},timezone_id='America/Los_Angeles')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto(url);page.locator('#dday').wait_for();assert page.locator('h1').inner_text()=='2027 겨울 성경 캠프'
    assert '등록 전' in page.locator('main').inner_text()
    for r in ['schedule','staff','meals','supplies','activities','notices','home']:
        page.locator(f'#nav a[href="#{r}"]').click();page.locator('main h1').wait_for()
    assert not errors,errors
    print('PASS production data: all seven routes, empty states, nested project path, no console errors')
    def intercept(route):
        key=route.request.url.rsplit('/',1)[-1].split('.')[0]
        route.fulfill(json=fixture[key])
    page.route('**/data/*.json',intercept)
    page.clock.install(time=__import__('datetime').datetime.fromisoformat('2027-01-12T09:45:00+09:00'))
    page.reload();page.locator('#live-activities').wait_for();assert 'TEST 활동 A' in page.locator('#live-activities').inner_text();assert 'TEST 메뉴' in page.locator('#live-meal').inner_text()
    assert '캠프 기간 중' in page.locator('#camp-state').inner_text()
    page.locator('#nav a[href="#schedule"]').click();page.locator('.event').first.wait_for()
    assert page.locator('.day-head').count()==3
    events=page.locator('.event');count=events.count();assert count==5
    e=page.locator('.event[data-activity="test-a"]');box=e.bounding_box();day=page.locator('.day-body').first.bounding_box();assert abs(box['height']/day['height']-90/840)<.003;assert abs((box['y']-day['y'])/day['height']-60/840)<.003
    assert e.evaluate('(x)=>getComputedStyle(x).getPropertyValue("--person").trim()')=='#8055b1'
    assert page.locator('.absence-band').count()==3
    page.locator('[data-absence="staff-001"]').uncheck();assert events.count()==count;assert page.locator('.absence-band').count()==2;assert page.locator('.event[data-activity="test-a"]').count()==1
    page.locator('[data-abs-all="off"]').click();assert events.count()==count;assert page.locator('.absence-band').count()==0
    assert page.locator('.event[data-activity="test-a"]').bounding_box()==box
    page.locator('#nav a[href="#staff"]').click();assert page.get_by_text('충돌 30분',exact=True).count()==2
    page.locator('#nav a[href="#schedule"]').click();page.locator('[data-abs-all="on"]').click();assert page.locator('.absence-band').count()==3
    page.locator('.event[data-activity="test-a"]').click();assert page.locator('dialog').is_visible();assert '1시간 30분' in page.locator('dialog').inner_text();assert page.locator('dialog a').get_attribute('href')=='https://example.com/';assert page.locator('dialog a').get_attribute('target')=='_blank';assert page.locator('dialog [data-supply-id="test-s2"]').count()==1;page.keyboard.press('Escape')
    page.locator('.event[data-activity="meal-12-lunch"]').click();assert 'TEST 메뉴' in page.locator('dialog').inner_text();page.locator('[data-close]').click()
    if os.getenv('CAMP_SCREENSHOTS'):page.screenshot(path='/tmp/camp-desktop.png',full_page=True)
    page.locator('#nav a[href="#meals"]').click();assert 'TEST 메뉴' in page.locator('main').inner_text()
    page.locator('#nav a[href="#supplies"]').click();assert '50%' in page.locator('main').inner_text();assert page.locator('main input[type=checkbox]').count()==0;state=page.locator('.supply-state').first.inner_text();page.locator('.supply-state').first.click();assert page.locator('.supply-state').first.inner_text()==state
    page.locator('#supply-filter').select_option('done');assert page.locator('[data-supply-id]').count()==1;page.locator('#supply-query').fill('없는 항목');assert page.locator('[data-supply-id]').count()==0
    # Update only JSON responses, reload; both views and readiness must reflect edits.
    fixture['meals'][0]['menu']=['TEST 변경 메뉴'];fixture['supplies'][1]['status']='done';page.reload();page.locator('#supply-results').wait_for();assert '100%' in page.locator('main').inner_text();page.locator('#nav a[href="#meals"]').click();assert 'TEST 변경 메뉴' in page.locator('main').inner_text();page.locator('#nav a[href="#schedule"]').click();page.locator('.event[data-activity="meal-12-lunch"]').click();assert 'TEST 변경 메뉴' in page.locator('dialog').inner_text();page.keyboard.press('Escape')
    print('PASS fixture: time proportionality, primary color, absence toggles preserve activities, conflicts, modal, links, read-only, filters, KST, JSON update')
    page.set_viewport_size({'width':375,'height':812});page.locator('[data-date="2027-01-13"]').click();assert page.locator('.day-body:visible').count()==1;assert page.locator('.event[data-activity="test-c"]').is_visible()
    for r in ['home','schedule','staff','meals','supplies','activities','notices']:
        page.locator(f'#nav a[href="#{r}"]').click();page.wait_for_timeout(50);assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'),r
    page.locator('#nav a[href="#schedule"]').click();page.locator('[data-date="2027-01-12"]').click()
    if os.getenv('CAMP_SCREENSHOTS'):page.screenshot(path='/tmp/camp-mobile.png',full_page=True)
    page.emulate_media(media='print');assert page.locator('.day-body:visible').count()==3;page.emulate_media(media='screen')
    page.locator('#theme').click();assert page.locator('html').get_attribute('data-theme')=='dark';assert not errors,errors
    print('PASS mobile 375 px: seven routes without page overflow, day tabs, three-day print layout, dark mode, no browser console errors')
    browser.close()
