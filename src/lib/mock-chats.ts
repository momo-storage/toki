// 채팅 이력 Mock 데이터 (Phase 4-2 레이아웃 확인용)
// 대화 내역 저장 기능 구현 시 LocalStorage 데이터로 교체한다.

export type ChatSummary = {
  id: string;
  title: string;
};

export const MOCK_CHATS: ChatSummary[] = [
  { id: "1", title: "Next.js App Router 구조 정리" },
  { id: "2", title: "주말 브런치 메뉴 추천" },
  { id: "3", title: "Tailwind CSS v4 테마 변수 사용법" },
  { id: "4", title: "React 19의 새로운 Hook 정리" },
  { id: "5", title: "이력서 자기소개 문장 다듬기" },
  { id: "6", title: "TypeScript 제네릭 예제 설명" },
  { id: "7", title: "제주도 2박 3일 여행 코스" },
  { id: "8", title: "웹 접근성 체크리스트 만들기" },
  { id: "9", title: "CSS Grid와 Flexbox 차이점" },
  { id: "10", title: "고양이가 좋아하는 장난감 추천" },
  { id: "11", title: "Git rebase와 merge 비교" },
  {
    id: "12",
    title:
      "아주 긴 대화 제목이 사이드바 너비를 넘어갈 때 말줄임 처리가 되는지 확인하기 위한 예시",
  },
  { id: "13", title: "포트폴리오 README 구성" },
  { id: "14", title: "SSE 스트리밍 동작 원리" },
  { id: "15", title: "건강한 아침 루틴 만들기" },
  { id: "16", title: "Vercel 배포 환경변수 설정" },
  { id: "17", title: "영어 이메일 정중하게 쓰기" },
  { id: "18", title: "LocalStorage 용량 제한" },
  { id: "19", title: "커피 원두 고르는 법" },
  { id: "20", title: "useEffect 정리 함수 이해하기" },
];
