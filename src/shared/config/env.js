// import.meta.env는 이 파일에서만 읽는다 (AGENTS.md CRITICAL).
// 예외: src/app/main.js는 개발용 가짜 응답을 빌드에서 빼기 위해 import.meta.env.DEV를 직접 쓴다.
export function getEnv() {
  return {
    // 백엔드 API 주소. 빈 문자열이면 같은 주소로 요청한다 (개발 중에는 Vite 프록시).
    apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
    // 채팅 서버 WebSocket 주소. 비어 있으면 같은 주소의 /ws/chat으로 연결한다 (개발 중에는 Vite 프록시).
    chatWsUrl: import.meta.env.VITE_CHAT_WS_URL || '/ws/chat',
    // 개발 서버에서 백엔드 대신 가짜 응답(MSW)을 쓸지
    apiMocking: import.meta.env.VITE_API_MOCKING === 'true',
  }
}
