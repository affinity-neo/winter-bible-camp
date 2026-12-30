# 2027 겨울 성경 캠프 | 스태프 운영 웹사이트

GitHub Pages에서 동작하는 한국어 읽기 전용 정적 사이트입니다. HTML/CSS/ES Modules/JSON만 사용하며, 빌드·백엔드·DB·토큰이 필요하지 않습니다.

## 초기 데이터 상태

- 확정된 정보: 2027-01-12(화) ~ 01-14(목), Asia/Seoul, 스태프 3명 및 지정 색상.
- 원본 시간표 이미지가 이 작업 환경에 제공되지 않았습니다. `schedule.json`, `absences.json`, `supplies.json`은 빈 배열입니다. 예시 활동을 실제 일정으로 배포하지 않습니다.
- `meals.json`은 요청에 따른 6개 점심/저녁 칸만 포함하며 시간·메뉴·담당자는 미정입니다. `notices.json`에 확인 항목 5개를 등록했습니다.
- 실제 시작/종료 시각은 `null`입니다. 이 경우 홈의 캠프 진행 상태는 한국 날짜의 시작(00:00)부터 마지막 날 종료(다음 날 00:00)까지를 기준으로 표시하며, 시각 미정 안내를 함께 표시합니다. 시간표 08:00~22:00는 **표시 범위 설정**일 뿐 실제 활동 시간이 아닙니다. 범위 밖에 일정이나 부재가 생기면 자동 확장됩니다.

## 1. 로컬에서 실행

ZIP을 압축 해제한 뒤 `winter-bible-camp` 폴더에서 다음 명령을 실행하세요.

```sh
python -m http.server 8000
```

브라우저에서 `http://localhost:8000/`을 엽니다. `index.html`을 파일 탐색기에서 더블 클릭하면 브라우저의 파일 보안 정책 때문에 JSON을 읽을 수 없으므로 HTTP 서버를 사용하세요. Node.js는 운영 사이트에 필요하지 않으며 검증 도구에만 사용됩니다.

## 2. GitHub Pages 배포

1. GitHub에서 `winter-bible-camp` 등 원하는 이름으로 저장소를 생성합니다. 공개 사이트임을 스태프에게 알려 주세요.
2. 압축 해제한 `winter-bible-camp` **폴더 내부의 파일과 하위 폴더**를 저장소 루트에 업로드합니다. `index.html`, `data/`, `.nojekyll`이 루트에 있어야 합니다. `tests/`는 검증용이며 배포에 필수는 아닙니다.
3. 저장소의 **Settings → Pages → Build and deployment**에서 Source를 **Deploy from a branch**, 브랜치를 `main`, 경로를 `/(root)`로 선택해 Save 합니다.
4. Pages 배포가 성공하면 Settings → Pages에 표시되는 주소를 엽니다. 기본 프로젝트 주소는 `https://<GitHub사용자명>.github.io/<저장소명>/` 형태입니다.
5. 관리자만 저장소 쓰기 권한을 갖도록 설정하고, 스태프에게 사이트 주소만 공유합니다.

CLI 사용 시 (새 빈 저장소 기준):

```sh
git init
git add .
git commit -m "Initial staff dashboard"
git branch -M main
git remote add origin https://github.com/YOUR_NAME/winter-bible-camp.git
git push -u origin main
```

이 파일은 아직 특정 GitHub 저장소에 실제 업로드되거나 Pages가 활성화되지 않았습니다. 계정/저장소 권한이 있는 관리자가 위 단계를 수행해야 합니다. 공개 Pages와 공개 저장소는 주소를 아는 누구나 접근할 수 있습니다. 민감한 개인 정보, 상세 개인 사정, 비밀번호 및 토큰을 넣지 마세요. 사이트는 인증 또는 접근 제어를 제공하지 않습니다.

## 3. 원본 파일 및 수정 방법

| 파일 | 수정할 내용 |
|---|---|
| `data/camp.json` | 캠프 이름, 기간, 확정 시작/종료 시각, 표시 범위, 원본 확인 안내 |
| `data/staff.json` | 스태프 ID, 이름, 색상(6자리 HEX) |
| `data/schedule.json` | 식사 외 활동명, 유형, 시간, 대표/보조 담당자, 상세 계획 |
| `data/absences.json` | 스태프별 확정 부재 구간 |
| `data/meals.json` | 식사 시간·메뉴·조리/배식/정리 담당자, 식재료, 상세 계획 |
| `data/supplies.json` | 준비물 목록, 수량, 담당자, 준비 상태, 보관 장소 |
| `data/notices.json` | 공지, 미정 사항, 회의 안건, 변경 이력 |

GitHub 웹 편집기나 AI 개발 도구에서 해당 JSON만 수정하고 커밋하세요. 변경 이력은 `notices.json`의 `changes`에 남깁니다. Pages가 새 커밋을 배포하면 스태프는 새로고침하여 최신 데이터를 읽습니다. 웹사이트 화면에서는 원본 데이터를 수정할 수 없습니다. 실시간 동기화나 자동 재배포를 위해 별도 서비스를 사용하지 않습니다.

스태프 이름을 바꿀 때는 `staff.json`의 `name`만 수정하고 ID는 유지하세요. 활동 이름을 바꿀 때도 ID를 유지합니다. 준비물과 미정 사항이 ID로 연결되기 때문입니다. 삭제 전에는 참조하는 다른 항목이 있는지 확인하세요.

### 데이터 형식

아래는 **형식 설명**입니다. 실제 데이터가 아니며, 확정된 내용만 등록하세요. JSON은 주석과 마지막 쉼표를 허용하지 않습니다. 미정은 문자열 `"미정"` 대신 `null` 또는 빈 배열 `[]`을 사용합니다. 시간은 `HH:mm` (시작 00:00~23:59, 종료는 24:00도 허용), 날짜는 `YYYY-MM-DD`입니다. 자정을 넘어가는 활동/부재는 날짜별 구간으로 나누고 고유 ID를 각각 부여하세요. 식사 이외 활동 유형: `common`(공통), `rest`(휴식), `worship`(예배), `program`(프로그램).

**schedule.json**: 배열 내 활동 하나의 필드

```json
{
  "id": "activity-001",
  "title": "확정된 활동명",
  "type": "program",
  "date": null,
  "start": null,
  "end": null,
  "leadId": null,
  "assistantIds": [],
  "description": null,
  "steps": [],
  "rules": [],
  "links": [],
  "cautions": null,
  "notes": null
}
```

`links`는 `[{"label":"자료명","url":"https://..."}]` 배열이고, `steps`와 `rules`는 문자열 배열입니다. 링크는 HTTP(S)만 허용하며, 실제 외부 자료의 공유 권한은 관리자가 확인해야 합니다. `leadId`는 대표 1명, `assistantIds`는 보조 스태프 ID 배열입니다. 담당자 정보는 이름 대신 ID로 참조합니다. 날짜나 시간 일부가 비어 있으면 미정 목록에 표시됩니다.

**absences.json**: 확정된 구간만 등록. 아직 시간을 모르면 `notices.json`의 `pending`에 기록합니다.

```json
{"id":"absence-001","staffId":"staff-001","date":"2027-01-12","start":"09:00","end":"10:00","notes":null}
```

**meals.json**: 초기 6개 항목의 ID를 유지하세요. `mealType`은 `lunch` 또는 `dinner`입니다. `menu`, `ingredients`는 문자열 배열, `cooks`, `servers`, `cleaners`는 스태프 ID 배열입니다. `start`, `end`, `cautions`, `notes`를 수정할 수 있습니다. 필요하면 `leadId`, `assistantIds`, `description`, `steps`, `rules`, `links`도 추가할 수 있습니다. 식사 활동 ID는 해당 식사의 ID이며, 시간 확정 시 자동으로 시간표에 표시됩니다. 대표 담당자가 없으면 중립색입니다. 당번 모두가 충돌 감지 대상입니다. `schedule.json`에 식사를 중복 등록하지 마세요.

**supplies.json**: 상태는 `todo`(미준비), `doing`(준비 중), `done`(완료)입니다.

```json
{
  "id":"supply-001", "name":"확정된 준비물명", "scope":"activity",
  "activityId":"activity-001", "requiredQty":null, "securedQty":null,
  "unit":null, "staffIds":[], "status":"todo", "dueDate":null,
  "location":null, "notes":null
}
```

공통 준비물은 `scope: "common"`, `activityId: null`로 설정합니다. 활동 준비물은 이미 존재하는 활동/식사 ID를 연결하세요. 완료율은 수량 비율이 아니라 완료 항목 수 / 등록 항목 수입니다. 등록 0개는 `등록 전`으로 표시됩니다.

**notices.json**: 4개 배열(`notices`, `pending`, `meetings`, `changes`)을 유지합니다.

```json
{
  "notices": [{"id":"notice-001","title":"공지 제목","date":"2027-01-12","important":true,"body":"공지 내용"}],
  "pending": [{"id":"pending-100","title":"확인 항목","category":"준비물","staffIds":[],"activityId":null,"dueDate":null,"status":"pending","notes":null}],
  "meetings": [{"id":"meeting-001","title":"회의 안건","date":null,"category":"운영","staffIds":[],"activityId":null,"notes":null}],
  "changes": [{"id":"change-100","at":"2027-01-01T12:00:00+09:00","title":"변경 제목","notes":"수정 파일 및 항목"}]
}
```

미정 상태는 `pending`, `discussing`, `confirmed`입니다. 홈의 미정 건수는 미정 목록의 미정/논의 중 항목을 셉니다. 모든 빈칸이 자동으로 개별 미정 건수에 합산되지는 않으므로 운영상 확인해야 할 항목을 `pending`에 등록합니다. 최신 업데이트는 `changes`의 가장 최근 `at`을 사용합니다.

## 4. 검증

Node.js 18 이상에서 의존성 설치 없이 실행:

```sh
npm run validate
npm test
```

`tests/fixture.js`는 실제 데이터와 분리된 합성 테스트입니다. 배포용 `data/`에 넣지 마세요. 브라우저 테스트는 선택 사항입니다. Python Playwright와 Chromium이 설치된 환경에서 프로젝트 상위 폴더를 서버 루트로 실행한 후 테스트합니다.

```sh
# 터미널 1: 프로젝트 상위 폴더에서
python -m http.server 8765
# 터미널 2: 프로젝트 폴더에서
python tests/browser_test.py
```

필요하면 `CHROMIUM_PATH` 환경변수로 Chromium 경로, `CAMP_TEST_URL`로 테스트 URL을 지정합니다. 브라우저 테스트는 합성 JSON을 네트워크 응답으로 주입하므로 실제 파일을 변경하지 않습니다. `TEST-REPORT.md`에 이 작업 환경에서 실행한 검증 결과 및 제한을 기록했습니다.

## 5. 운영 및 구현상의 제한

- 부재 시간 체크박스 및 다크 모드만 브라우저 로컬 설정에 저장합니다. JSON 데이터는 변경하지 않습니다.
- 부재-활동 충돌은 확정 구간에 대해 검사하며, 시작/종료가 맞닿기만 한 구간은 제외합니다. 미확정 시간/담당자는 검사가 불가능합니다. 겹치는 부재 기록이 여러 개라면 활동-스태프-부재 구간별로 각각 집계합니다.
- 일정이 매우 짧거나 겹침이 많으면 시간 비례 배치를 유지하기 위해 카드 내용 일부가 잘릴 수 있습니다. 카드를 클릭하거나 활동 상세 계획을 이용하면 전체 내용을 확인할 수 있습니다. 모바일은 날짜별 시간축과 별도의 순서 목록을 제공합니다.
- 날짜를 넘기는 단일 활동은 지원하지 않습니다. 야간 활동은 종료 `24:00`과 다음 날 시작 `00:00`을 기준으로 두 구간으로 나누어 등록하세요.
- 공개 사이트의 외부 링크는 자료 제공자 권한을 자동 검사하지 않습니다. 실제 링크의 접근 가능성은 배포 전 확인하세요.
