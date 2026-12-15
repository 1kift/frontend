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

## 실제 백엔드로 확인하기
1. 백엔드(`1kift/backend`)를 `localhost:8080`에 띄운다.
2. `npm run dev`로 열고 `/login`에서 시드 계정(`user1@gmail.com` / `asdf1234`)으로 로그인한다.
- 로그인은 10분 동안 유지된다. 만료되면 로그인 화면으로 이동한다.
- 토큰을 `.env`나 `VITE_` 변수에 넣지 않는다 (빌드 결과물에 그대로 들어간다).
- 개발 모드에서만 열리는 화면은 `src/app/router/dev-routes.js`에 있다. 배포 빌드에는 들어가지 않는다.
