// 무료 사용량 보호를 위한 채팅 제한값
// 서버(요청 검증)와 클라이언트(입력 제한·대화 길이 안내)가 같은 값을 사용한다.

/** 한 번의 요청에 포함할 수 있는 최대 메시지 수 (사용자 + AI) */
export const MAX_MESSAGES = 40;

/** 메시지 한 개의 최대 글자 수 */
export const MAX_MESSAGE_LENGTH = 4000;

/** 요청 본문 최대 크기 (바이트). 메시지 40개와 긴 AI 답변을 포함해도 충분한 크기 */
export const MAX_REQUEST_BODY_BYTES = 512 * 1024;
