# Phase B 실행 절차 — Supabase 연결과 배포

이 문서는 사람이 한 번 해야 하는 설정과, 코드가 기대하는 상태를 정리한다.
코드는 Supabase 설정이 없어도 로컬 모드로 동작한다. 아래를 마치면 원격 모드가 켜진다.

## 1. 현재 검증 상태

| 항목 | 상태 |
|---|---|
| 마이그레이션 SQL (`supabase/migrations/0001_game_core.sql`) | 로컬 PostgreSQL 16에서 실행 검증 — `npm run verify:db` |
| RLS·멱등성·동시성 검사 (`supabase/tests/`) | 통과 |
| Edge Function (`supabase/functions/game/index.ts`) | `deno check` 통과. **실제 Supabase 런타임에서는 아직 실행하지 않았다** |
| 도메인 복사본 (`supabase/functions/game/_shared/domain/`) | `npm run sync:domain`으로 생성. 직접 수정 금지 |
| 소셜 로그인 (카카오·구글) | 로그인 게이트까지 확인. **실제 OAuth 왕복은 프로젝트 연결 후 검증 필요** |

## 2. Supabase 프로젝트 만들기

1. https://supabase.com/dashboard 에서 프로젝트 생성. 리전은 **Northeast Asia (Seoul)**.
2. 데이터베이스 비밀번호는 비밀번호 관리자에 저장. 이 값과 `service_role` 키는 저장소나 채팅에 붙여넣지 않는다.
3. 개발 중에는 Free 플랜으로 충분하다. 실사용자를 받기 전에 Pro로 올린다(무료 플랜은 7일 미사용 시 일시정지).

## 3. 소셜 로그인 설정

카카오와 구글은 Supabase 대시보드의 Authentication → Providers에서 켠다.
각 제공자 콘솔에 Supabase가 안내하는 **Callback URL**을 등록해야 한다.

- **카카오**: Kakao Developers에서 앱 생성 → REST API 키를 Client ID로, 발급한 Client Secret을 입력 → Redirect URI 등록.
  Supabase 공식 안내: https://supabase.com/docs/guides/auth/social-login/auth-kakao
- **구글**: Google Cloud Console에서 OAuth 클라이언트(웹) 생성 → 승인된 리디렉션 URI에 Supabase callback 등록.
- **사이트 URL / 리디렉션 허용 목록**: 배포 도메인과 로컬 개발 주소(`http://localhost:5173`)를 추가해야 `redirectTo`가 동작한다.

## 4. 저장소 연결과 DB 적용

```bash
npm install -g supabase            # Supabase CLI
supabase login
supabase init                      # supabase/ 설정 파일 생성(이미 있는 디렉터리와 충돌하면 기존 파일 유지)
supabase link --project-ref <프로젝트 ref>
supabase db push                   # supabase/migrations/*.sql 적용
```

`supabase/tests/stubs.sql`은 로컬 검증용 흉내 코드다. **원격에는 적용하지 않는다.** `db push`는 migrations만 올린다.

## 5. Edge Function 배포

```bash
npm run sync:domain                # 도메인이 바뀌었다면 복사본을 다시 만든다
supabase functions deploy game
```

Edge Function은 `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`를 런타임에 자동으로 받는다. 직접 설정할 것은 없다.

## 6. 클라이언트 환경변수

빌드 시점에 들어가는 값이다. 배포 환경(호스팅 서비스의 환경변수 설정)에 넣는다.

```
VITE_SUPABASE_URL=https://<프로젝트 ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon public 키>
```

`anon` 키는 공개돼도 된다. 보안은 RLS와 서버 함수가 지킨다. 이 키 외에는 클라이언트에 어떤 비밀도 두지 않는다.

## 7. 확인 순서

1. `npm run verify:db`가 통과하는지(로컬 PostgreSQL 필요)
2. 앱에서 카카오·구글 로그인이 돌아와 세션이 잡히는지
3. 로그인 후 강아지 생성 → 새로고침 → 다른 기기에서 같은 계정으로 로그인해 같은 강아지가 보이는지
4. 케어 행동을 연타해도 쿨다운과 코인이 한 번만 반영되는지

## 8. 알려진 한계

- Edge Function의 쿨다운·성장 판정은 도메인 코드를 복사해 쓴다. 원본을 고치면 `npm run sync:domain`을 잊지 않는다.
- 원장 중복 검사(`hasRequest`)와 DB 검사는 최근 200건 캐시가 아니라 DB 전체를 본다. 클라이언트 `ledger`는 표시용 최근 200건일 뿐이다.
- 로그아웃은 페이지를 새로고침한다. 이전 계정의 상태가 메모리에 남지 않게 하기 위해서다.
