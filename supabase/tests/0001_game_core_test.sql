-- 실행: psql -v ON_ERROR_STOP=1 -f supabase/tests/stubs.sql -f supabase/migrations/0001_game_core.sql -f supabase/tests/0001_game_core_test.sql
-- 모든 검사는 실패 시 exception을 던진다. 끝까지 도달하면 통과다.
begin;

insert into auth.users (id) values
  ('11111111-1111-1111-1111-111111111111'),
  ('22222222-2222-2222-2222-222222222222');

-- 1) 로컬 세이브 이관: 처음 한 번만 성공한다
do $$
declare r text;
begin
  r := public.import_local_save(
    '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001',
    '{"mbti":"ENFP","breedId":"golden-retriever","name":"코코","bornAt":"2026-01-01T00:00:00Z",
      "gauges":{"satiety":80,"affection":90,"vitality":75},"gaugesAt":"2026-01-01T00:00:00Z","carePoints":2}',
    10);
  if r <> 'ok' then raise exception 'import 1차 실패: %', r; end if;
  r := public.import_local_save(
    '11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002',
    '{"mbti":"ENFP","breedId":"golden-retriever","name":"다른이름","bornAt":"2026-01-01T00:00:00Z",
      "gauges":{"satiety":1,"affection":1,"vitality":1},"gaugesAt":"2026-01-01T00:00:00Z","carePoints":0}',
    999);
  if r <> 'exists' then raise exception 'import 2차는 exists여야 한다: %', r; end if;
end $$;

do $$
begin
  if (select coins from public.wallets where player_id = '11111111-1111-1111-1111-111111111111') <> 10 then
    raise exception '이관 후 코인이 10이어야 한다 (재이관으로 덮이면 안 된다)';
  end if;
  if (select name from public.pets where player_id = '11111111-1111-1111-1111-111111111111') <> '코코' then
    raise exception '이관된 강아지 이름이 달라졌다';
  end if;
end $$;

-- 2) 케어 적립: 같은 request_id 재시도는 두 번째부터 duplicate이고 코인이 늘지 않는다
do $$
declare r1 text; r2 text; r3 text;
begin
  r1 := public.persist_care('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001',
    'feed', 3, now(), '2026-01-01T00:00:00Z', '{"satiety":95,"affection":90,"vitality":75}', now(), 3, now());
  if r1 <> 'ok' then raise exception '첫 케어 실패: %', r1; end if;

  -- 재시도는 이미 gauges_at이 바뀐 뒤에 오므로 기대값이 낡았다. 그래도 duplicate가 먼저 걸려야 한다.
  r2 := public.persist_care('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000001',
    'feed', 3, now(), '2026-01-01T00:00:00Z', '{"satiety":95,"affection":90,"vitality":75}', now(), 4, now());
  if r2 <> 'duplicate' then raise exception '재시도는 duplicate여야 한다: %', r2; end if;

  -- 다른 요청인데 스냅샷이 낡았다면 conflict이고 아무 것도 바뀌지 않는다
  r2 := public.persist_care('11111111-1111-1111-1111-111111111111', 'bbbbbbbb-0000-0000-0000-000000000005',
    'pet', 1, now(), '2026-01-01T00:00:00Z', '{"satiety":1,"affection":1,"vitality":1}', now(), 9, now());
  if r2 <> 'conflict' then raise exception '낡은 스냅샷은 conflict여야 한다: %', r2; end if;

  r3 := public.persist_care('33333333-3333-3333-3333-333333333333', 'bbbbbbbb-0000-0000-0000-000000000009',
    'pet', 1, now(), '2026-01-01T00:00:00Z', '{"satiety":1,"affection":1,"vitality":1}', now(), 1, now());
  if r3 <> 'no-pet' then raise exception '강아지 없는 플레이어는 no-pet이어야 한다: %', r3; end if;
end $$;

do $$
begin
  if (select coins from public.wallets where player_id = '11111111-1111-1111-1111-111111111111') <> 13 then
    raise exception '코인은 10 + 3 = 13이어야 한다 (재시도가 적립되면 안 된다)';
  end if;
  if (select care_points from public.pets where player_id = '11111111-1111-1111-1111-111111111111') <> 3 then
    raise exception '케어 포인트는 첫 요청 결과(3)여야 한다';
  end if;
end $$;

-- 3) RLS: 자기 행만 보인다
set local role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
begin
  if (select count(*) from public.pets) <> 1 then raise exception '본인 강아지 1마리가 보여야 한다'; end if;
  if (select count(*) from public.wallets) <> 1 then raise exception '본인 지갑 1개가 보여야 한다'; end if;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', true);
do $$
begin
  if (select count(*) from public.pets) <> 0 then raise exception '남의 강아지가 보이면 안 된다'; end if;
  if (select count(*) from public.care_events) <> 0 then raise exception '남의 원장이 보이면 안 된다'; end if;
end $$;

-- 4) RLS: 클라이언트는 자기 지갑이라도 직접 쓸 수 없다.
--    update 정책이 없으므로 에러 없이 영향 행 0개가 된다. 코인이 바뀌지 않는 것이 핵심이다.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', true);
do $$
declare n integer;
begin
  update public.wallets set coins = 999999 where player_id = auth.uid();
  get diagnostics n = row_count;
  if n <> 0 then raise exception '클라이언트 직접 갱신이 막혀야 한다 (영향 행 %)', n; end if;

  begin
    insert into public.wallets (player_id, coins) values (auth.uid(), 999999);
    raise exception '클라이언트 직접 삽입이 막혀야 한다';
  exception when insufficient_privilege or check_violation or others then
    if sqlerrm like '클라이언트%' then raise; end if;
  end;
end $$;

-- 5) 클라이언트는 persist_care 함수를 호출할 수 없다
do $$
begin
  begin
    perform public.persist_care('22222222-2222-2222-2222-222222222222', gen_random_uuid(),
      'feed', 999, now(), now(), '{"satiety":1,"affection":1,"vitality":1}', now(), 1, now());
    raise exception 'authenticated가 persist_care를 호출하면 안 된다';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
do $$ begin
  if (select coins from public.wallets where player_id = '11111111-1111-1111-1111-111111111111') <> 13 then
    raise exception '클라이언트 쓰기 시도 후에도 코인은 13이어야 한다';
  end if;
end $$;
rollback;
\echo 'ALL DB CHECKS PASSED'
