-- 품종 직접 선택으로 바뀌면서 MBTI 열을 없앤다.
-- 기존 강아지의 견종(breed_id)은 그대로 남는다.

alter table public.pets drop column if exists mbti;

-- 로컬 세이브 이관: mbti 없이 견종 id만 받는다.
-- create or replace는 기존 실행 권한(grant)을 유지한다.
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
    player_id, breed_id, name, born_at,
    gauge_satiety, gauge_affection, gauge_vitality, gauges_at, care_points
  ) values (
    p_player,
    p_pet->>'breedId',
    p_pet->>'name',
    (p_pet->>'bornAt')::timestamptz,
    (p_pet->'gauges'->>'satiety')::numeric,
    (p_pet->'gauges'->>'affection')::numeric,
    (p_pet->'gauges'->>'vitality')::numeric,
    (p_pet->>'gaugesAt')::timestamptz,
    (p_pet->>'carePoints')::integer
  );

  insert into public.wallets (player_id, coins) values (p_player, p_coins)
  on conflict (player_id) do update set coins = excluded.coins;

  if p_coins > 0 then
    insert into public.care_events (player_id, request_id, kind, action, coin_delta)
    values (p_player, p_request_id, 'migration', null, p_coins);
  end if;

  return 'ok';
end;
$$;
