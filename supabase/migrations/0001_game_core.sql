-- doglife Phase B: 서버 권위 게임 상태.
-- 원칙: 클라이언트는 이 테이블들을 읽기만 한다. 모든 쓰기는 서비스 역할로 실행되는
-- Edge Function과 security definer 함수를 거친다. 클라이언트 쓰기 정책은 만들지 않는다.

create extension if not exists pgcrypto;

-- 강아지. 플레이어당 1마리(Phase B 범위). 게이지는 스냅샷이고 현재 값은 읽는 쪽에서 유도한다.
create table public.pets (
  id              uuid primary key default gen_random_uuid(),
  player_id       uuid not null unique references auth.users(id) on delete cascade,
  mbti            text not null check (mbti in (
                    'ENFP','ENFJ','ENTP','ENTJ','ESFP','ESFJ','ESTP','ESTJ',
                    'INFP','INFJ','INTP','INTJ','ISFP','ISFJ','ISTJ','ISTP')),
  breed_id        text not null,
  name            text not null check (char_length(name) between 1 and 12),
  born_at         timestamptz not null,
  gauge_satiety   numeric(6,2) not null check (gauge_satiety between 0 and 100),
  gauge_affection numeric(6,2) not null check (gauge_affection between 0 and 100),
  gauge_vitality  numeric(6,2) not null check (gauge_vitality between 0 and 100),
  gauges_at       timestamptz not null,
  care_points     integer not null default 0 check (care_points >= 0),
  last_feed_at    timestamptz,
  last_walk_at    timestamptz,
  last_pet_at     timestamptz,
  created_at      timestamptz not null default now()
);

-- 지갑. 코인은 음수가 될 수 없다(현재 적립만 있고 차감 경로는 Phase B 상점에서 추가).
create table public.wallets (
  player_id  uuid primary key references auth.users(id) on delete cascade,
  coins      integer not null default 0 check (coins >= 0),
  updated_at timestamptz not null default now()
);

-- 원장. append-only. (player_id, request_id)가 멱등성 키다.
-- 클라이언트가 같은 요청을 재시도해도 두 번째 insert는 충돌해 적립되지 않는다.
create table public.care_events (
  player_id    uuid not null references auth.users(id) on delete cascade,
  request_id   uuid not null,
  kind         text not null default 'care' check (kind in ('care', 'migration')),
  action       text check (action in ('feed', 'walk', 'pet')),
  coin_delta   integer not null check (coin_delta >= 0),
  performed_at timestamptz not null default now(),
  primary key (player_id, request_id)
);
create index care_events_player_time on public.care_events (player_id, performed_at desc);

-- RLS: 자기 행만 읽는다. insert/update/delete 정책은 의도적으로 없다.
alter table public.pets        enable row level security;
alter table public.wallets     enable row level security;
alter table public.care_events enable row level security;

create policy pets_read_own on public.pets
  for select to authenticated using (player_id = auth.uid());
create policy wallets_read_own on public.wallets
  for select to authenticated using (player_id = auth.uid());
create policy care_events_read_own on public.care_events
  for select to authenticated using (player_id = auth.uid());

-- 케어 행동 1건을 한 트랜잭션으로 반영한다.
-- 1) 플레이어 행을 잠가 같은 플레이어의 요청을 직렬화한다.
-- 2) 같은 request_id가 이미 있으면 'duplicate'(재시도). 상태는 바꾸지 않는다.
-- 3) p_expected_gauges_at이 현재 gauges_at과 다르면 'conflict'.
--    Edge Function은 읽은 스냅샷으로 쿨다운과 게이지를 계산했으므로, 그 사이에 다른 요청이
--    반영됐다면 계산이 틀어진다. 이 검사가 동시 요청으로 쿨다운을 뚫는 경로를 막는다.
-- 4) 원장·강아지·지갑을 같은 트랜잭션에서 갱신한다.
create or replace function public.persist_care(
  p_player            uuid,
  p_request_id        uuid,
  p_action            text,
  p_coin_delta        integer,
  p_performed_at      timestamptz,
  p_expected_gauges_at timestamptz,
  p_gauges            jsonb,
  p_gauges_at         timestamptz,
  p_care_points       integer,
  p_last_action       timestamptz
) returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pet record;
begin
  select id, gauges_at into v_pet from public.pets where player_id = p_player for update;
  if v_pet.id is null then
    return 'no-pet';
  end if;

  if exists (select 1 from public.care_events
             where player_id = p_player and request_id = p_request_id) then
    return 'duplicate';
  end if;

  if v_pet.gauges_at <> p_expected_gauges_at then
    return 'conflict';
  end if;

  insert into public.care_events (player_id, request_id, kind, action, coin_delta, performed_at)
  values (p_player, p_request_id, 'care', p_action, p_coin_delta, p_performed_at);

  update public.pets set
    gauge_satiety   = (p_gauges->>'satiety')::numeric,
    gauge_affection = (p_gauges->>'affection')::numeric,
    gauge_vitality  = (p_gauges->>'vitality')::numeric,
    gauges_at       = p_gauges_at,
    care_points     = p_care_points,
    last_feed_at    = case when p_action = 'feed' then p_last_action else last_feed_at end,
    last_walk_at    = case when p_action = 'walk' then p_last_action else last_walk_at end,
    last_pet_at     = case when p_action = 'pet'  then p_last_action else last_pet_at  end
  where id = v_pet.id;

  insert into public.wallets (player_id, coins, updated_at)
  values (p_player, p_coin_delta, now())
  on conflict (player_id) do update
    set coins = public.wallets.coins + excluded.coins, updated_at = now();

  return 'ok';
end;
$$;

-- 로그인 시 로컬 세이브 이관. 서버에 이미 강아지가 있으면 아무것도 하지 않는다(1회성).
create or replace function public.import_local_save(
  p_player      uuid,
  p_request_id  uuid,
  p_pet         jsonb,
  p_coins       integer
) returns text
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.pets where player_id = p_player) then
    return 'exists';
  end if;

  insert into public.pets (
    player_id, mbti, breed_id, name, born_at,
    gauge_satiety, gauge_affection, gauge_vitality, gauges_at, care_points
  ) values (
    p_player,
    p_pet->>'mbti',
    p_pet->>'breedId',
    p_pet->>'name',
    (p_pet->>'bornAt')::timestamptz,
    (p_pet->'gauges'->>'satiety')::numeric,
    (p_pet->'gauges'->>'affection')::numeric,
    (p_pet->'gauges'->>'vitality')::numeric,
    (p_pet->>'gaugesAt')::timestamptz,
    (p_pet->>'carePoints')::integer
  );

  -- 코인은 클라이언트가 보낸 값을 그대로 믿지 않는다. 호출 전에 Edge Function이 상한으로 깎는다.
  insert into public.wallets (player_id, coins) values (p_player, p_coins)
  on conflict (player_id) do update set coins = excluded.coins;

  if p_coins > 0 then
    insert into public.care_events (player_id, request_id, kind, action, coin_delta)
    values (p_player, p_request_id, 'migration', null, p_coins);
  end if;

  return 'ok';
end;
$$;

-- 실행 권한: 클라이언트 역할에는 함수 실행을 주지 않는다.
revoke all on function public.persist_care(uuid, uuid, text, integer, timestamptz, timestamptz, jsonb, timestamptz, integer, timestamptz) from public, anon, authenticated;
revoke all on function public.import_local_save(uuid, uuid, jsonb, integer) from public, anon, authenticated;
grant execute on function public.persist_care(uuid, uuid, text, integer, timestamptz, timestamptz, jsonb, timestamptz, integer, timestamptz) to service_role;
grant execute on function public.import_local_save(uuid, uuid, jsonb, integer) to service_role;
