// import.meta.env는 이 파일에서만 읽는다 (AGENTS.md CRITICAL).
export function getEnv() {
  return {
    // 백엔드 API 주소. 빈 문자열이면 같은 주소로 요청한다 (개발 중에는 Vite 프록시).
    apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
    // 채팅 서버 WebSocket 주소
    chatWsUrl: import.meta.env.VITE_CHAT_WS_URL ?? 'ws://127.0.0.1:8081/ws/chat',
  }
}
