# 워크플로우: Stitch 디자인을 DESIGN.md에 반영하기

어떤 AI 도구에서든 "docs/workflows/design-sync.md대로 Stitch 바뀐 것 반영해 줘"로 쓴다. Claude Code에서는 `/design-sync`. Stitch에서 디자인을 바꾼 사람이 이 절차까지 끝내야 코드에 들어간다. Stitch만 고치면 아무도 모른다.

## 원칙 (ADR-011)
- **가져오는 것**: 색, 글꼴, 글자 크기, 모서리, 간격, 그림자, 컴포넌트의 생김새.
- **가져오지 않는 것**: 상품 컨셉(럭키박스 등), 화면 구성, 영어 문구, Stitch 설명 글에만 있는 약속.
- Stitch 설명 글과 Stitch 화면 코드가 다르면 **화면 코드**(실제로 그려진 값)를 따른다.
- 커밋된 뒤에는 저장소의 `DESIGN.md`가 기준이다. Stitch는 참고용이다.

## 1. Stitch에서 받기
- Stitch에서 DESIGN.md를 내보내 저장소 밖(예: `~/Downloads/stitch-DESIGN.md`)에 둔다.
- 바뀐 화면이 있으면 화면 코드(HTML)나 이미지도 받는다. 값이 설명 글과 다를 때 확인용이다.

## 2. 비교
```bash
npx @google/design.md@0.4.0 diff DESIGN.md ~/Downloads/stitch-DESIGN.md
```
바뀐 토큰(colors, typography, rounded, spacing)만 골라낸다.

## 3. 반영
- front matter의 토큰 값을 고친다. Kift가 더한 `components:`와 `description`은 지우지 않는다.
- 본문에서 Kift가 더한 절("Kift:"로 시작하는 절, Voice & Content Strategy, Kift 컴포넌트, Do's and Don'ts)은 덮어쓰지 않는다.
- 새 색 조합(글자색/배경색)이 생기면 대비를 잰다. 본문 글자 4.5:1, 큰 글자·아이콘 3:1 이상이어야 한다. 값을 "Kift: 코드에서 쓰는 색 이름" 표에 적는다.
- 화면 코드에서 쓰는 토큰 이름이 바뀌거나 없어지면 `grep -rn '<옛 이름>' src`로 쓰는 곳을 찾아 PR 본문에 적는다.

## 4. 검증
```bash
npm run design:lint     # 오류·경고 0
npm run design:tokens   # src/styles/tokens.css 다시 만들기 (손으로 고치지 않는다)
npm run design:check    # 토큰 동기화, 화면 코드의 임의값·색 값·style
npm run build
VITE_API_MOCKING=true npm run dev   # 바뀐 화면을 눈으로 확인
```

## 5. PR
- 브랜치 `feature-shared-design-<내용>`, 커밋 `[docs] ...`. `.github/CODEOWNERS`의 DESIGN.md 담당자 리뷰를 받는다.
- PR 본문: 바뀐 토큰 목록, 대비 값, 바뀐 화면 스크린샷(전, 후).
- 코드에서 새 토큰이 먼저 필요해졌다면 이 순서를 거꾸로 한다: `DESIGN.md`를 PR로 바꾸고, 필요하면 Stitch에도 반영한다. 코드에 임의값을 먼저 쓰지 않는다.
