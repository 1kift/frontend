---
name: review
description: 현재 브랜치나 작업 중인 변경 사항을 팀 체크리스트(폴더·의존 방향, ADR 스택, AGENTS.md CRITICAL, DESIGN.md, 접근성, 테스트, API 계약)로 리뷰할 때 사용한다.
---

`docs/workflows/review.md`를 읽고 그 체크리스트와 출력 형식을 그대로 따르라.

체크리스트는 이 파일에 복사하지 않는다. 원본은 `docs/workflows/review.md`이고, 다른 AI 도구를 쓰는 팀원과 사람 리뷰어도 같은 문서를 쓴다.

리뷰 대상: $ARGUMENTS (비어 있으면 `git diff develop...HEAD`와 작업 중인 변경)
