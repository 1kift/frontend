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

## 실제 백엔드로 확인하기 (로그인 기능이 생기기 전, 개발 모드에서만)
로그인 화면(auth 파트)이 아직 없어서, 로그인이 필요한 API는 토큰을 직접 넣어서 확인한다 (ADR-015).
1. 백엔드(`1kift/backend`)를 `localhost:8080`에 띄운다.
2. 시드 계정으로 로그인해서 `data.accessToken`을 복사한다.
   ```bash
   curl -s localhost:8080/api/v1/auth/login -H 'Content-Type: application/json' \
     -d '{"email":"user1@gmail.com","password":"asdf1234"}'
   ```
3. `npm run dev`로 연 브라우저의 개발자 도구 콘솔에서 넣는다.
   ```js
   sessionStorage.setItem('kift.dev.accessToken', '<accessToken>')
   ```
4. 토큰은 10분 동안만 쓸 수 있다. 요청이 401로 실패하면 2~3을 다시 한다.
- 토큰을 `.env`나 `VITE_` 변수에 넣지 않는다 (빌드 결과물에 그대로 들어간다).
- 개발 모드에서만 열리는 화면은 `src/app/router/dev-routes.js`에 있다. 배포 빌드에는 들어가지 않는다.
