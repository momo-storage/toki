# toki. 디자인 개선 작업 내역

[디자인 검토 보고서](./design-review.md)의 결정 사항에 따라 진행한 단계별 작업 내역이다.

| 단계           | 내용                             | 상태 |
| -------------- | -------------------------------- | ---- |
| Design Phase 1 | 디자인 토큰 및 공통 스타일       | 완료 |
| Design Phase 2 | Welcome 및 입력창 레이아웃       | 대기 |
| Design Phase 3 | 채팅 메시지 및 마크다운          | 대기 |
| Design Phase 4 | 사이드바, 팝업, 상태 표현        | 대기 |
| Design Phase 5 | 반응형 및 회귀 테스트, 문서 갱신 | 대기 |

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
- 커밋: 미진행 (승인 대기)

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

### 다음 단계

- Design Phase 2: Welcome 및 입력창 레이아웃 (승인 대기)
