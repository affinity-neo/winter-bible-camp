# 2027 겨울 성경 캠프

GitHub Pages 기반 읽기 전용 스태프 안내 사이트입니다. 첫 화면은 전체 시간표이며 메뉴는 시간표, 식단, 체크리스트 3개입니다.

## 데이터 원본
- `data/camp.json`: 캠프 이름, 기간, 시간표 범위
- `data/staff.json`: 스태프 이름과 색상
- `data/schedule.json`: 식사 외 일정 및 활동 상세
- `data/provisions.json`: 구매 품목 가격·수량·링크, 날짜별 간식·물품 배분, 활동별 상품 배분 (재고 초과 및 참조 검증)
- `data/meals.json`: 점심·저녁·간식 시간, 메뉴, 담당
- `data/absences.json`: 스태프 부재 시간
- `data/supplies.json`: 공통·활동별 체크리스트 및 완료 상태
- `data/notices.json`: 화면에 표시하지 않는 준비 업무(tasks)와 변경 이력(changes)

`notices.json`의 `tasks`에는 업무 제목, 마감일, 상태, 담당자 ID, 메모를 저장합니다. 화면 메뉴를 늘리지 않고 AI가 후속 데이터 수정 시 참고할 운영 업무 목록입니다.

일정은 사용자가 전달한 최신 수정 내용을 우선 반영합니다. 이전 손글씨 시간표 이미지는 현재 작업에서 다시 확인할 수 없어, 이미지에만 있을 수 있는 추가 메모는 추정하지 않습니다. 확인된 정보만 JSON에 추가하세요.

식사와 간식은 `meals.json`만 수정하며, 시간이 지정된 항목은 시간표에도 자동 반영됩니다. 시간이 미정인 간식은 식단에만 표시됩니다. 스태프 ID는 고정 참조값이며 색상은 `staff.json`에서 변경할 수 있습니다. 담당자 ID는 활동의 `leadId`와 `assistantIds`에 지정합니다. 부재 시간은 별도 `absences.json`에 저장합니다.

체크리스트 항목의 `scope`는 `common` 또는 `activity`입니다. 활동별 준비물은 기존 활동 ID를 `activityId`에 지정합니다. 준비 상태는 원본 JSON에 따라 읽기 전용 아이콘으로 표시됩니다. 체크리스트에서 활동별 상세 안내를 펼쳐 확인할 수 있습니다.

## 실행 및 검증
로컬에서는 `python -m http.server 8000` 후 `http://localhost:8000/`에 접속합니다. Node.js 환경에서 `npm run validate`, `npm test`를 실행할 수 있습니다.
