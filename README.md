# Kift 프론트엔드

정해진 시각에 열리는 이벤트에서 기프티콘을 1,000원에 한정 수량으로 판매하는 서비스("천원의 행복")의 웹 프론트엔드입니다.

- 팀 규칙(사람과 모든 AI 도구 공통): [`AGENTS.md`](AGENTS.md)
- 폴더 구조와 주고받는 값의 규칙: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)
- 하네스 운영(작업 분담, 규칙 변경 절차): [`docs/HARNESS.md`](docs/HARNESS.md)

## 시작하기
```bash
nvm use        # Node 26 (.nvmrc)
npm install
npm run dev    # http://localhost:5173, /api는 localhost:8080 백엔드로 전달
VITE_API_MOCKING=true npm run dev   # 백엔드 없이 가짜 응답으로
npm run test   # 테스트
```
