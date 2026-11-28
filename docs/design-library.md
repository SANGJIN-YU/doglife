# 디자인 라이브러리 (Figma)

파일: https://www.figma.com/design/tzr6sjmRvsSabKi95ZHy9Y

- **Cover & Foundations**: 커버, 시맨틱 컬러 스와치
- **Components**: `Dog / Base`(귀 variant 3종), `Item / Head`, `Item / Neck`, `Item / Face`, `Dog / Composite`(INSTANCE_SWAP 슬롯 3개)
- **외주 발주 가이드**: 캔버스 규격(240×240), 부착 앵커 좌표, 색 토큰, 발주 체크리스트

변수 컬렉션: Primitives(원시 26개), Color(시맨틱 14개, 원시값 alias), Layout(spacing·radius 9개). 모든 변수에 scope와 WEB code syntax(`var(--…)`)가 지정돼 있다.
코드의 `src/styles/tokens.css`와 이름이 맞춰져 있어 토큰을 한쪽에서 고치면 다른 쪽도 같이 고친다.

Starter 플랜 제약: 페이지 3개, 다중 모드 불가.
