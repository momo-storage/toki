# toki. 디자인 개선 작업 내역

[디자인 검토 보고서](./design-review.md)의 결정 사항에 따라 진행한 단계별 작업 내역이다.

| 단계           | 내용                             | 상태                         |
| -------------- | -------------------------------- | ---------------------------- |
| Design Phase 1 | 디자인 토큰 및 공통 스타일       | 완료 (`40d3a9a`)             |
| Design Phase 2 | Welcome 및 입력창 레이아웃       | 완료 (`663d71e`)             |
| Design Phase 3 | 채팅 메시지 및 마크다운          | 종료 (미커밋, 리뉴얼로 대체) |
| Design Phase 4 | 사이드바, 팝업, 상태 표현        | 종료 (리뉴얼로 대체)         |
| Design Phase 5 | 반응형 및 회귀 테스트, 문서 갱신 | 종료 (리뉴얼로 대체)         |

> **2026-12-02 방향 전환**: 감성적인 개인용 AI 채팅 서비스로 전면 리뉴얼하기로 결정해, Design Phase 3~5 계획을 종료했다. 시안 3종(`docs/design-concepts/`) 중 **B. 말랑 토키**를 최종 디자인으로 확정했으며, 이후 작업은 Renewal Phase 1~3으로 진행한다. 리뉴얼 결과보고서는 `docs/reports/`에 작성한다. 아래 Design Phase 1~3 기록은 이력으로 남긴다.

## 리뉴얼 진행 상태 (말랑 토키)

| 단계            | 내용                                        | 상태                    | 결과보고서                          |
| --------------- | ------------------------------------------- | ----------------------- | ----------------------------------- |
| Renewal Phase 1 | 디자인 토큰, 폰트, 마스코트, 전체 레이아웃  | 완료 (디자인 최종 승인) | `docs/reports/renewal-phase-1-2.md` |
| Renewal Phase 2 | Welcome, 채팅, 입력창, 팝업 및 모든 상태 UI | 완료 (디자인 최종 승인) | `docs/reports/renewal-phase-1-2.md` |
| Renewal Phase 3 | 반응형, 기능 회귀 검증 및 문서 정리         | 완료 (최종 승인)        | `docs/reports/renewal-phase-3.md`   |

**리뉴얼 완료 (2026-12-02):** Renewal Phase 1~3을 모두 완료하고 최종 승인받았다. 최종 결과보고서는 `docs/reports/renewal-final.md`다.

## 적용 결정 사항

- 디자인 콘셉트: 마침표(.)를 활용한 브랜드 아이덴티티, 기존 toki. 브랜드 컬러 유지, 과도한 장식 없는 상용 서비스 수준
- 토큰: `primary-hover`를 어두운 계열로 변경, `surface`·`danger`·`code` 추가, `background`·`sidebar`·`primary` 유지, 타입 스케일 및 `button-secondary` 추가, 신규·변경 컬러 명도 대비 확인
- Welcome: 왼쪽 정렬 + 브랜드 심볼, 제목 "좋은 대화는 여기서 시작돼요.", 구체적인 추천 질문(텍스트 목록형), 빈 상태 입력창 가운데 배치, 첫 메시지 후 하단 배치
- 채팅: AI 화자 표시, 턴 단위 간격, 말풍선, 마크다운 타이포그래피·코드 블록, 표 이중 테두리 수정, 마침표 대기 표시, 오류·상태 안내
- 사이드바 및 기타: 새 채팅 버튼·선택 항목 무게 조정, 더보기 메뉴 펼침 구조 유지, 모바일 터치 영역 확대, Header 하단 1px border, 안내 문구 정책 유지, 삭제 확인 팝업 개선
- 작업 원칙: 비즈니스 로직·API 연동, 접근성·키보드·초점 관리, 기능·반응형 정책 유지. 라이브러리 추가 및 과도한 리팩토링 금지

---

## Design Phase 1. 디자인 토큰 및 공통 스타일

- 작업일: 2026-12-01
- 커밋: `40d3a9a` feat(design): 디자인 토큰 및 공통 스타일 개선

### 요약

토큰과 공통 버튼 스타일을 추가했다. 이번 단계에서 화면에 보이는 변화는 Primary 버튼의 hover 색뿐이며, 새 토큰을 각 화면에 적용하는 작업은 Phase 2~4에서 진행한다.

### 변경 사항

#### `src/app/globals.css`

| 항목                      | 변경 내용                                                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `primary-hover`           | `#19A7CE` → `color-mix(in srgb, primary, foreground 20%)` = **#165F81**                                        |
| `surface` (신규)          | `#FFFFFF`. 입력창, 표 헤더, 팝업, 보조 버튼 등 흰 표면                                                         |
| `danger` (신규)           | `#B42318`. 삭제 등 되돌릴 수 없는 동작과 오류 표시                                                             |
| `code` (신규)             | `color-mix(in srgb, background, foreground 5%)` = **#EBE7E8**. 코드 블록·인라인 코드 배경                      |
| 타입 스케일 (신규)        | `text-display` 32px / 1.25 / -0.02em, `text-title` 22px / 1.4 / -0.01em, `text-heading` 18px / 1.5             |
| `--font-mono`             | `ui-monospace, SFMono-Regular, Menlo, Consolas, "Pretendard Variable", Pretendard, monospace`                  |
| `button-secondary` (신규) | 흰 표면 + `border` + `primary` 텍스트. hover 시 테두리 `primary`·텍스트 `primary-hover`, active 시 `code` 배경 |
| 상단 주석                 | `primary-hover`를 "확정 컬러"에서 제외하고 생성 방식을 설명하도록 수정                                         |

타입 스케일 사용 기준:

| 토큰           | 크기 / 줄 높이 | 용도                           |
| -------------- | -------------- | ------------------------------ |
| `text-display` | 32px / 40px    | Welcome 제목                   |
| `text-title`   | 22px / 30.8px  | 마크다운 1단계 제목            |
| `text-heading` | 18px / 27px    | 마크다운 2단계 제목, 팝업 제목 |
| `text-base`    | 16px / 28px    | 본문 (`leading-7`과 함께 사용) |
| `text-sm`      | 14px           | 보조 텍스트                    |
| `text-xs`      | 12px           | 캡션, 안내 문구                |

#### 컴포넌트

`bg-white` 8곳을 `bg-surface`로 교체했다. 값이 같아 화면 변화는 없다.

| 파일                              | 대상                            |
| --------------------------------- | ------------------------------- |
| `src/components/chat-input.tsx`   | 입력창 박스                     |
| `src/components/chat-view.tsx`    | 추천 질문 hover·active          |
| `src/components/markdown.tsx`     | 코드 블록, 표 헤더, 인라인 코드 |
| `src/components/message-list.tsx` | 오류 박스                       |
| `src/components/sidebar.tsx`      | 제목 수정 input, 더보기 메뉴    |

### 명도 대비 확인

WCAG 대비 계산식으로 신규·변경 컬러를 확인했다.

| 조합                                           | 대비                  | 비고                  |
| ---------------------------------------------- | --------------------- | --------------------- |
| 흰 텍스트 / `primary-hover` #165F81            | **7.03:1**            | 기존 #19A7CE는 2.81:1 |
| 흰 텍스트 / `primary` (참고)                   | 5.83:1                | 유지                  |
| 흰 텍스트 / `danger`                           | **6.57:1**            |                       |
| `danger` 텍스트 / `background` · `surface`     | **5.88 / 6.57:1**     |                       |
| `danger` 텍스트 / `sidebar` · `sidebar-hover`  | 4.14 / 3.63:1         | 4.5:1 미만            |
| `foreground` / `code`                          | **11.97:1**           |                       |
| `muted` / `code`                               | 3.88:1                | 4.5:1 미만            |
| `foreground` · `muted` · `primary` / `surface` | 14.68 / 4.76 / 5.83:1 |                       |

4.5:1 미만 조합은 다음 단계에서 아래처럼 피한다.

- Phase 3: 코드 블록 언어 라벨은 `muted` 대신 `foreground`를 사용한다.
- Phase 4: 더보기 메뉴의 "삭제" 텍스트는 사이드바 배경이 아닌 `surface` 위에만 둔다.

### 렌더링 확인

프로덕션 빌드, Chrome 1440×900에서 확인했다.

- hover 시 "새 채팅"·전송 버튼 실제 배경색: `srgb(0.087, 0.371, 0.507)` = **#165F81** (의도한 값과 일치)
- `bg-surface` 요소 실제 배경색: `rgb(255, 255, 255)` (기존과 같음)
- Welcome 화면: 변경 전후 캡처가 바이트 단위로 동일 (화면 변화 없음)
- `button-secondary`, `danger`, 타입 스케일은 아직 사용처가 없어 Tailwind v4가 CSS에 출력하지 않는다. 실제 화면 확인은 적용하는 Phase에서 진행한다.

#### 스크린샷

새 채팅 버튼 hover:

| 변경 전 (#19A7CE)                                                                | 변경 후 (#165F81)                                                               |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| ![변경 전 새 채팅 hover](./screenshots/design-phase-1/before-hover-new-chat.png) | ![변경 후 새 채팅 hover](./screenshots/design-phase-1/after-hover-new-chat.png) |

전송 버튼 hover (변경 후):

![변경 후 전송 버튼 hover](./screenshots/design-phase-1/after-hover-send.png)

Welcome 1440×900 (변경 전후 동일):

![Welcome 1440](./screenshots/design-phase-1/welcome-1440.png)

### 테스트 결과

| 항목               | 결과                                                               |
| ------------------ | ------------------------------------------------------------------ |
| `format:check`     | 통과                                                               |
| `lint`             | 통과                                                               |
| `typecheck`        | 통과                                                               |
| `build`            | 통과                                                               |
| `npm run test:e2e` | **112 passed, 19 skipped** (skip은 기존 데스크톱/모바일 전용 조건) |

### 발견된 문제

- **빌드 캐시가 갱신되지 않음**: 첫 `npm run build`는 성공했지만 결과 CSS가 변경 전 그대로였다(`#19A7CE`, `bg-surface` 규칙 없음). `.next/cache`를 지우고 다시 빌드하니 정상 반영됐다. Turbopack 캐시가 CSS 변경을 반영하지 못한 것으로 보인다. 이후 단계에서도 빌드 결과 CSS를 직접 확인하고, 같은 증상이 있으면 `.next/cache`를 지운 뒤 다시 빌드한다.

---

## Design Phase 2. Welcome 및 입력창 레이아웃

- 작업일: 2026-12-01
- 커밋: `663d71e` feat(design): Welcome 및 입력창 레이아웃 개선

### 요약

Welcome을 왼쪽 정렬로 바꾸고 브랜드 심볼, 새 제목, 구체적인 추천 질문 목록을 적용했다. 빈 상태에서는 인사말·입력창·추천 질문을 화면 가운데에 함께 두고, 첫 메시지 이후에는 기존처럼 입력창을 하단에 둔다. 입력창은 다시 마운트되지 않아 입력값과 초점이 유지된다.

### 변경 사항

#### `src/components/logo.tsx`

- `BrandMark` 컴포넌트 추가: 파비콘(`src/app/icon.svg`)과 같은 "t + 마침표" 심볼을 인라인 SVG로 렌더링한다.
- 색은 `fill-primary`·`fill-white`·`fill-sidebar` 토큰을 사용하고, 장식 요소라 `aria-hidden`으로 숨긴다.
- Phase 3의 AI 화자 표시에도 재사용한다.

#### `src/components/chat-view.tsx`

| 항목           | 변경 전                                | 변경 후                                                                                              |
| -------------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| 정렬           | 가운데 정렬                            | 왼쪽 정렬 (채팅 본문 정렬과 일치)                                                                    |
| 브랜드 표시    | 워드마크 `toki.` (36px)                | 브랜드 심볼 (모바일 32px, `sm` 이상 40px)                                                            |
| 제목           | "무엇을 도와드릴까요?" (24px)          | "좋은 대화는 여기서 시작돼요." 모바일 `text-2xl`, `sm` 이상 `text-display`(32px). 마침표만 `primary` |
| 보조 문구      | 영문 슬로건 (가운데)                   | 영문 슬로건 유지 (왼쪽, `muted`)                                                                     |
| 추천 질문      | 아이콘 + 추상적 문구, 2×2 카드         | 바로 보낼 수 있는 구체적 문구 4개, 구분선이 있는 텍스트 목록. hover·누름 시 `primary` 텍스트         |
| 추천 질문 제목 | 없음 (`ul`의 `aria-label="추천 질문"`) | 보이는 제목 "이렇게 시작해 보세요" (`h2`), `ul`은 `aria-labelledby`로 연결                           |
| 입력창 위치    | 항상 하단                              | 빈 상태: 인사말 아래 가운데 묶음 / 메시지가 생기면 하단                                              |

추천 질문 (360px에서도 한 줄에 들어가는 길이):

- 회의 일정 변경 메일을 정중하게 써 줘
- useEffect와 useLayoutEffect 차이 알려 줘
- 제주 1박 2일 여행 일정을 짜 줘
- 4주 러닝 입문 계획을 세워 줘

구현 방식:

- **입력창 재마운트 방지**: `ChatView` 자식 순서를 "본문 → 상태 안내 → 입력 영역 → 추천 질문(빈 상태에서만)"으로 고정하고, 빈 상태 여부(`isWelcome`)에 따라 className만 바꾼다. React가 입력 영역을 같은 요소로 유지한다.
- **세로 가운데 배치**: 인사말에 `mt-auto`, 추천 질문에 `mb-auto`를 준다. `justify-center`와 달리 화면보다 길어지면 위쪽이 잘리지 않고 스크롤된다. 빈 상태에서만 바깥 컨테이너에 `overflow-y-auto`를 적용한다.
- **불러오기 전 상태**: 저장된 대화를 불러오기 전(`isLoaded` false)에는 기존처럼 하단 배치를 유지한다.
- 쓰지 않게 된 `welcome-heading` id와 lucide 아이콘 import를 제거했다.

#### `src/components/chat-input.tsx`

- 개인정보·AI 답변 안내 문구를 가운데 정렬에서 왼쪽 정렬(`text-pretty`, `px-1`)로 바꿨다. 문구는 기존 정책 그대로다.

#### 모바일 로고 중복 해소

Welcome에서 워드마크 대신 브랜드 심볼을 사용해, 텍스트 로고 `toki.`는 모든 해상도에서 한 곳(사이드바 또는 Header)에만 보인다. Header 로직은 바꾸지 않았다.

#### 테스트

| 파일                             | 변경                                                |
| -------------------------------- | --------------------------------------------------- |
| `tests/e2e/support/chat-mock.ts` | `openApp`이 기다리는 Welcome 제목을 새 문구로 변경  |
| `tests/e2e/history.spec.ts`      | Welcome 제목 확인 2곳을 새 문구로 변경              |
| `tests/e2e/chat.spec.ts`         | 추천 질문 목록 이름을 "이렇게 시작해 보세요"로 변경 |

### 추가 검증 결과

프로덕션 빌드(API Key 없음)를 Chrome으로 확인했다. 360·390px은 터치 기기(`hasTouch`, `isMobile`)로 실행했다.

| 검증 항목                | 방법                                                                                | 결과                                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 입력창 재마운트          | 입력창 DOM 노드에 표시를 남기고 첫 메시지 전송 후 같은 노드인지 확인 (1440, 360)    | 같은 노드 유지                                                                                                                                               |
| 입력값 유실              | 첫 메시지 후 입력하고 상태 전환(응답 종료) 이후 값 확인                             | 값 유지                                                                                                                                                      |
| 초점 유지                | 데스크톱 Enter 전송 후 활성 요소 확인                                               | 입력창에 초점 유지                                                                                                                                           |
| 추천 질문 (마우스·터치)  | 클릭 후 입력값·초점·화면 확인                                                       | 입력창에 문구 반영, 초점 이동, 자동 전송 안 함                                                                                                               |
| 추천 질문 (키보드)       | Tab으로 이동 후 Enter                                                               | 입력창에 문구 반영, 초점 이동                                                                                                                                |
| Tab 순서                 | 입력창에서 Tab 3회                                                                  | 전송 버튼 → 추천 질문 1 → 추천 질문 2                                                                                                                        |
| 첫 메시지 이후 배치      | 추천 질문 제거, 입력창 하단 위치 확인                                               | 추천 질문 제거, 입력창 하단                                                                                                                                  |
| 한 화면 표시             | Welcome 스크롤 영역의 `scrollHeight <= clientHeight` (4개 해상도)                   | 모두 한 화면에 표시 (360×640 포함)                                                                                                                           |
| 가로 스크롤              | `scrollWidth > innerWidth` (4개 해상도)                                             | 없음                                                                                                                                                         |
| 가상 키보드 (시뮬레이션) | 360×640에서 입력창 초점 후 뷰포트 높이를 340px로 축소 (`resizes-content` 동작 흉내) | 입력창 노출, 초점 유지, 페이지 세로 스크롤 없음                                                                                                              |
| 개인정보 안내 문구       | 4개 해상도에서 노출 확인                                                            | 모두 표시                                                                                                                                                    |
| 텍스트 로고 노출 개수    | 보이는 `toki` 워드마크 수 (4개 해상도)                                              | 모두 1개                                                                                                                                                     |
| 빌드 결과 CSS            | `.next/cache` 삭제 후 빌드, CSS에서 클래스 확인                                     | `sm:text-display`, `--text-display*`, `fill-primary`, `fill-sidebar`, `mt-auto`, `mb-auto`, `divide-border`, `text-pretty`, `active:text-primary-hover` 반영 |

가상 키보드는 뷰포트 높이 축소로 흉내 낸 결과다. 실제 iOS Safari·Android 키보드 동작은 Phase 8-2 수동 검증 항목으로 남는다.

### 스크린샷

변경 전 스크린샷은 Phase 1 이전에 캡처했다. Phase 1에서 Welcome 화면이 바뀌지 않았음을 확인했으므로 비교에 그대로 사용했다.

#### Welcome

| 해상도   | 변경 전                                                   | 변경 후                                                  |
| -------- | --------------------------------------------------------- | -------------------------------------------------------- |
| 1440×900 | ![](./screenshots/design-phase-2/before-welcome-1440.png) | ![](./screenshots/design-phase-2/after-welcome-1440.png) |
| 1024×768 | ![](./screenshots/design-phase-2/before-welcome-1024.png) | ![](./screenshots/design-phase-2/after-welcome-1024.png) |
| 390×844  | ![](./screenshots/design-phase-2/before-welcome-390.png)  | ![](./screenshots/design-phase-2/after-welcome-390.png)  |
| 360×640  | ![](./screenshots/design-phase-2/before-welcome-360.png)  | ![](./screenshots/design-phase-2/after-welcome-360.png)  |

#### 대화 화면 (입력창 하단 배치)

입력창 배치는 기존과 같고, 안내 문구가 왼쪽 정렬로 바뀌었다. 변경 전 캡처는 사이드바 대화가 4개, 변경 후는 3개인 데이터로 촬영했다.

| 해상도   | 변경 전                                                | 변경 후                                               |
| -------- | ------------------------------------------------------ | ----------------------------------------------------- |
| 1440×900 | ![](./screenshots/design-phase-2/before-chat-1440.png) | ![](./screenshots/design-phase-2/after-chat-1440.png) |
| 1024×768 | ![](./screenshots/design-phase-2/before-chat-1024.png) | ![](./screenshots/design-phase-2/after-chat-1024.png) |
| 390×844  | ![](./screenshots/design-phase-2/before-chat-390.png)  | ![](./screenshots/design-phase-2/after-chat-390.png)  |
| 360×640  | ![](./screenshots/design-phase-2/before-chat-360.png)  | ![](./screenshots/design-phase-2/after-chat-360.png)  |

#### 동작 확인

추천 질문 선택 후 (1440×900, 입력창에 문구 반영·초점 표시):

![](./screenshots/design-phase-2/after-suggestion-selected-1440.png)

첫 메시지 전송 후 (API Key가 없어 오류 응답. 입력창이 하단으로 이동하고 입력값 유지):

| 1440×900                                                       | 360×640                                                       |
| -------------------------------------------------------------- | ------------------------------------------------------------- |
| ![](./screenshots/design-phase-2/after-first-message-1440.png) | ![](./screenshots/design-phase-2/after-first-message-360.png) |

가상 키보드 시뮬레이션 (360×640 → 높이 340px):

![](./screenshots/design-phase-2/after-keyboard-sim-360.png)

### 테스트 결과

| 항목               | 결과                                               |
| ------------------ | -------------------------------------------------- |
| `format:check`     | 통과                                               |
| `lint`             | 통과                                               |
| `typecheck`        | 통과                                               |
| `build`            | 통과 (`.next/cache` 삭제 후 빌드)                  |
| `npm run test:e2e` | **112 passed, 19 skipped** (약 1.1분, 재시도 없음) |

### 발견된 문제 및 조치

- **E2E 1차 실행 실패 (97 failed, 9.3분)**: 공통 헬퍼 `openApp`(`tests/e2e/support/chat-mock.ts`)이 이전 Welcome 제목을 기다리고 있었다. 테스트 문구를 갱신할 때 spec 파일만 확인하고 support 헬퍼를 빠뜨린 누락이다. 헬퍼를 쓰는 테스트마다 기본 대기 시간(10초)을 다 채워 실행이 길어졌다. 재시도 설정(`retries`)은 없어 재시도로 인한 지연은 아니다. 헬퍼를 수정한 뒤 다시 실행해 전부 통과했다. 앱 기능 문제는 아니다.
- **제목 자간 덮어쓰기**: 제목의 `tracking-tight`가 `text-display` 토큰의 자간(-0.02em)을 덮어써 제거했다.
- **빌드 캐시**: Phase 1과 같은 증상을 막기 위해 매 빌드 전 `.next/cache`를 지우고 결과 CSS를 확인했다.

---

## Design Phase 3. 채팅 메시지 및 마크다운

- 작업일: 2026-12-01
- 커밋: 미진행 (승인 대기)
- 검증 방식: CLAUDE.md 17장 지침 적용 (전체 E2E 생략, 변경 영역 테스트만 선별 실행)

### 요약

AI 화자 표시를 브랜드 심볼과 작은 이름으로 바꾸고, 질문과 답변을 턴 단위로 묶는 간격을 적용했다. 마크다운 제목 위계와 블록 간격을 정리하고, 코드 블록·인라인 코드는 테두리 없는 `code` 배경으로 바꿨다. 표 이중 테두리를 없애고, 응답 대기 표시를 문장 끝 마침표가 움직이는 형태로 바꿨다.

### 변경 사항

#### `src/components/message-list.tsx`

| 항목           | 변경 전                                | 변경 후                                                                                     |
| -------------- | -------------------------------------- | ------------------------------------------------------------------------------------------- |
| AI 화자 표시   | 워드마크 `toki.` (16px Bold)           | `Speaker`: `BrandMark`(20px) + `toki.`(14px Medium, `muted`). 응답 제목과 경쟁하지 않음     |
| 메시지 간격    | 모든 메시지 `gap-8`(32px)              | 질문 → 답변 `mt-4`(16px), 답변 → 다음 질문 `mt-10`(40px). 첫 질문은 `first-of-type:mt-0`    |
| 사용자 말풍선  | 모서리 16px, `py-3`, 최대 너비 85%     | 오른쪽 아래만 `rounded-control`(10px)로 말하는 방향 표시, `py-2.5`, `sm` 이상 최대 너비 75% |
| 응답 대기 표시 | "답변을 준비하고 있어요" + 점 3개 펄스 | "답변을 준비하고 있어요" 끝의 마침표 하나가 커졌다 작아짐 (`motion-safe:animate-dot`)       |

- 화자 표시는 `article`의 `aria-label="toki. 응답"`과 중복되어 `aria-hidden`으로 숨긴다. (이전에는 워드마크 텍스트가 함께 읽혔다)
- 응답 대기·응답 없음 블록(`AssistantBlock`)과 오류 박스에도 같은 `mt-4` 간격을 적용했다. 오류 박스 디자인은 Phase 4에서 바꾼다.

#### `src/components/markdown.tsx`

| 요소         | 변경 전                              | 변경 후                                                        |
| ------------ | ------------------------------------ | -------------------------------------------------------------- |
| `#` → h2     | 20px Bold, `mt-6 mb-3`               | `text-title` 22px Bold, `mt-8 mb-3`                            |
| `##` → h3    | 18px Bold, `mt-6 mb-3`               | `text-heading` 18px Semibold, `mt-7 mb-2`                      |
| `###` → h4   | 16px Semibold, `mt-5 mb-2`           | 16px Semibold, `mt-6 mb-2`                                     |
| 블록 간격    | `my-3`·`my-4` 혼용                   | 문단·목록·인용·코드·표 `my-4`로 통일                           |
| 중첩 목록    | 바깥 목록과 같은 `my-3`              | 목록 안의 목록은 `my-1` (`[li_&]:my-1`)                        |
| 목록 기호    | 본문 색                              | `marker:text-muted`                                            |
| 구분선 `---` | 스타일 없음                          | `my-6 border-border`                                           |
| 코드 블록    | 흰 배경 + 테두리 + 헤더 구분선       | `bg-code`, 테두리·구분선 없음. 언어 라벨 `text-foreground`     |
| 인라인 코드  | 흰 배경 + 테두리, `rounded`          | `bg-code`, 테두리 없음, `rounded-sm`                           |
| 표           | 마지막 행 아래 선과 표 테두리가 겹침 | 마지막 행 `td`의 아래 선 제거 (`[tr:last-child>&]:border-b-0`) |

#### `src/components/copy-button.tsx`

- 텍스트가 보이는 복사 버튼(코드 블록, `showText`)은 `text-foreground`를 사용한다. `code` 배경 위 `muted` 대비(3.88:1)를 피하기 위함이다. 응답 복사 버튼(아이콘만)은 기존처럼 `text-muted`.

#### `src/app/globals.css`

- `--animate-dot`과 `@keyframes dot` 추가: 1.4초 주기로 크기 1 → 0.5, 투명도 1 → 0.5 → 1. Tailwind 기본 애니메이션에 크기 변화가 없어 정의했다.

### 검증 결과

프로덕션 빌드를 Chrome으로 확인했다. 390·360px은 터치 기기로 실행했다.

| 항목                     | 결과                                                                                                                                                                                                                                   |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 턴 간격 (1440)           | 질문 → 답변 16px, 답변 → 다음 질문 40px                                                                                                                                                                                                |
| 제목 위계 (1440)         | h2 22px/700, h3 18px/600, h4 16px/600                                                                                                                                                                                                  |
| 코드 블록                | 배경 #EBE7E8(`code`), 언어 라벨 `rgb(31, 41, 55)`(`foreground`)                                                                                                                                                                        |
| 인라인 코드              | 배경 `code`, 테두리 0px                                                                                                                                                                                                                |
| 말풍선 모서리            | `16px 16px 10px` (오른쪽 아래만 10px)                                                                                                                                                                                                  |
| 표 이중 테두리           | 마지막 행 `td` 아래 선 0px (1440, 390, 360)                                                                                                                                                                                            |
| 가로 넘침 (1440·390·360) | 페이지 가로 스크롤 없음. 코드 블록은 블록 안에서 스크롤. 표는 390·360에서 표 안에서만 스크롤                                                                                                                                           |
| 코드 복사                | "복사됨" 표시, 클립보드에 코드 내용 복사                                                                                                                                                                                               |
| 응답 상태 동작           | 재생성 버튼 표시, 대기 중 상태 안내 "답변을 생성하고 있어요." 유지                                                                                                                                                                     |
| 대기 표시 애니메이션     | 기본: `animation-name: dot` / 동작 줄이기(`reduce`): `none` (움직이지 않는 마침표)                                                                                                                                                     |
| 빌드 결과 CSS            | `animate-dot`, `@keyframes dot`, `bg-code`, `text-title`, `text-heading`, `rounded-br-control`, `sm:max-w-[75%]`, `[tr:last-child>&]:border-b-0`, `[li_&]:my-1`, `marker:text-muted`, `first-of-type:mt-0` 반영. 캐시 삭제 없이 반영됨 |

### 스크린샷

변경 전후 모두 같은 대화 데이터(2턴, 제목·중첩 목록·인용·긴 코드·6열 표 포함)로 캡처했다. 변경 전 화면은 작업 내용을 `git stash`로 잠시 보관하고 이전 커밋(`663d71e`)을 빌드해 캡처했다.

#### 대화 상단 (화자 표시, 턴 간격, 말풍선, 제목, 중첩 목록)

| 해상도   | 변경 전                                                    | 변경 후                                                   |
| -------- | ---------------------------------------------------------- | --------------------------------------------------------- |
| 1440×900 | ![](./screenshots/design-phase-3/before-chat-top-1440.png) | ![](./screenshots/design-phase-3/after-chat-top-1440.png) |
| 390×844  | ![](./screenshots/design-phase-3/before-chat-top-390.png)  | ![](./screenshots/design-phase-3/after-chat-top-390.png)  |
| 360×640  | ![](./screenshots/design-phase-3/before-chat-top-360.png)  | ![](./screenshots/design-phase-3/after-chat-top-360.png)  |

#### 코드 블록 및 표

| 해상도   | 변경 전                                                     | 변경 후                                                    |
| -------- | ----------------------------------------------------------- | ---------------------------------------------------------- |
| 1440×900 | ![](./screenshots/design-phase-3/before-chat-code-1440.png) | ![](./screenshots/design-phase-3/after-chat-code-1440.png) |
| 390×844  | ![](./screenshots/design-phase-3/before-chat-code-390.png)  | ![](./screenshots/design-phase-3/after-chat-code-390.png)  |
| 360×640  | ![](./screenshots/design-phase-3/before-chat-code-360.png)  | ![](./screenshots/design-phase-3/after-chat-code-360.png)  |

#### 응답 대기 표시

| 해상도   | 변경 전                                                   | 변경 후                                                  |
| -------- | --------------------------------------------------------- | -------------------------------------------------------- |
| 1440×900 | ![](./screenshots/design-phase-3/before-waiting-1440.png) | ![](./screenshots/design-phase-3/after-waiting-1440.png) |
| 360×640  | ![](./screenshots/design-phase-3/before-waiting-360.png)  | ![](./screenshots/design-phase-3/after-waiting-360.png)  |

마침표 확대 (애니메이션 중간 프레임이라 작게 보임):

![](./screenshots/design-phase-3/after-waiting-closeup-1440.png)

코드 복사 완료:

![](./screenshots/design-phase-3/after-code-copied.png)

### 테스트 결과

| 항목                                              | 결과                                                                |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| `format:check`                                    | 통과                                                                |
| `lint`                                            | 통과                                                                |
| `typecheck`                                       | 통과                                                                |
| `build`                                           | 통과                                                                |
| 선별 E2E: `chat.spec.ts`, `a11y.spec.ts` (chrome) | **15 passed, 1 skipped** (18.5초). skip은 모바일 전용 Drawer 테스트 |
| 전체 E2E                                          | 미실행 (Design Phase 5에서 1회 진행)                                |

선별 기준: 메시지 목록 마크업(화자 표시, 대기 표시)이 바뀌어 마크다운·복사·중지·재생성·오류·상태 안내를 검증하는 두 파일을 실행했다. 가로 넘침은 위 렌더링 확인에서 측정했다.

### 참고 및 미해결 사항

- 확인 스크립트에서 코드·응답 복사 직후 바로 텍스트를 읽어 "복사됨"을 놓쳤다. 측정 시점 문제로, 직후 캡처와 선별 E2E(`응답·코드 복사`)에서 정상 동작을 확인했다.
- 좁은 화면의 표에서 "Phase 7"처럼 공백이 있는 셀이 두 줄로 나뉜다. 기존 `td`의 `break-keep` 동작이며 이번 범위에서 바꾸지 않았다.
- 오류 박스와 상태 안내(중지·잘림·불완전)의 디자인은 Phase 4에서 진행한다.

### 다음 단계

- Design Phase 3은 커밋하지 않고 종료했다. 기능·접근성 관련 개선(화자 표시 스크린 리더 숨김, 턴 단위 간격, 목록 안 목록 간격, 구분선 스타일)은 리뉴얼 구현에 반영했다. 자세한 내용은 `docs/reports/renewal-phase-1-2.md` 참고.
