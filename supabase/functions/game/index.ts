// doglife 게임 서버. 클라이언트는 요청만 보내고, 상태 판정은 도메인 코드(_shared/domain)가 한다.
// 요청 본문의 시각은 신뢰하지 않는다. 시각은 항상 서버 시계에서 읽는다.
//
// ops:
//   load    → 현재 상태 조회
//   care    → { requestId, action } 케어 행동 반영 (멱등)
//   import  → { requestId, state } 로컬 세이브 1회 이관 (코인은 상한으로 깎는다)

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { applyCareAction, capCoinsForMigration } from './_shared/domain/game.ts';
import { breedById } from './_shared/domain/breeds.ts';
import { clampGauge } from './_shared/domain/stats.ts';
import { growthProgress } from './_shared/domain/growth.ts';
import { MBTI_CODES, type CareActionKey, type GameState, type Pet } from './_shared/domain/types.ts';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIONS: readonly CareActionKey[] = ['feed', 'walk', 'pet'];
const MAX_CONFLICT_RETRIES = 3;

interface PetRow {
  id: string;
  mbti: string;
  breed_id: string;
  name: string;
  born_at: string;
  gauge_satiety: number;
  gauge_affection: number;
  gauge_vitality: number;
  gauges_at: string;
  care_points: number;
  last_feed_at: string | null;
  last_walk_at: string | null;
  last_pet_at: string | null;
}

const ms = (iso: string | null) => (iso ? Date.parse(iso) : undefined);

function rowToPet(r: PetRow): Pet {
  const lastActionAt: Partial<Record<CareActionKey, number>> = {};
  const feed = ms(r.last_feed_at);
  const walk = ms(r.last_walk_at);
  const pet = ms(r.last_pet_at);
  if (feed !== undefined) lastActionAt.feed = feed;
  if (walk !== undefined) lastActionAt.walk = walk;
  if (pet !== undefined) lastActionAt.pet = pet;
  return {
    id: r.id,
    mbti: r.mbti as Pet['mbti'],
    breedId: r.breed_id,
    name: r.name,
    bornAt: Date.parse(r.born_at),
    gauges: {
      satiety: Number(r.gauge_satiety),
      affection: Number(r.gauge_affection),
      vitality: Number(r.gauge_vitality),
    },
    gaugesAt: Date.parse(r.gauges_at),
    carePoints: r.care_points,
    lastActionAt,
  };
}

function stateFromPet(pet: Pet | null, coins: number): GameState {
  return { version: 1, pet, coins, ledger: [] };
}

async function loadPet(admin: SupabaseClient, playerId: string): Promise<PetRow | null> {
  const { data, error } = await admin.from('pets').select('*').eq('player_id', playerId).maybeSingle();
  if (error) throw error;
  return data as PetRow | null;
}

async function loadCoins(admin: SupabaseClient, playerId: string): Promise<number> {
  const { data, error } = await admin.from('wallets').select('coins').eq('player_id', playerId).maybeSingle();
  if (error) throw error;
  return data?.coins ?? 0;
}

async function hasRequest(admin: SupabaseClient, playerId: string, requestId: string): Promise<boolean> {
  const { data, error } = await admin
    .from('care_events').select('request_id')
    .eq('player_id', playerId).eq('request_id', requestId).maybeSingle();
  if (error) throw error;
  return data !== null;
}

async function currentState(admin: SupabaseClient, playerId: string) {
  const row = await loadPet(admin, playerId);
  const coins = await loadCoins(admin, playerId);
  return stateFromPet(row ? rowToPet(row) : null, coins);
}

async function handleLoad(admin: SupabaseClient, playerId: string) {
  const state = await currentState(admin, playerId);
  return json({ ok: true, state, growth: state.pet ? growthProgress(state.pet.carePoints) : null });
}

async function handleCare(admin: SupabaseClient, playerId: string, body: Record<string, unknown>) {
  const requestId = body.requestId;
  const action = body.action;
  if (typeof requestId !== 'string' || !UUID.test(requestId)) return json({ ok: false, reason: 'bad-request-id' }, 400);
  if (typeof action !== 'string' || !ACTIONS.includes(action as CareActionKey)) return json({ ok: false, reason: 'bad-action' }, 400);

  // 재시도 판정은 쿨다운보다 먼저 한다. 성공한 요청의 재시도는 쿨다운에 걸려 409가 되면 안 된다.
  if (await hasRequest(admin, playerId, requestId)) {
    return json({ ok: true, status: 'duplicate', state: await currentState(admin, playerId) });
  }

  for (let attempt = 0; attempt < MAX_CONFLICT_RETRIES; attempt += 1) {
    const row = await loadPet(admin, playerId);
    if (!row) return json({ ok: false, reason: 'no-pet' }, 404);

    const pet = rowToPet(row);
    const coins = await loadCoins(admin, playerId);
    const now = Date.now();
    const result = applyCareAction(stateFromPet(pet, coins), action as CareActionKey, now, requestId);

    if (!result.ok) {
      if (result.reason === 'cooldown') return json({ ok: false, reason: 'cooldown', retryAfterMs: result.retryAfterMs }, 409);
      return json({ ok: false, reason: result.reason }, 400);
    }

    const next = result.state.pet!;
    const nowIso = new Date(now).toISOString();
    const { data, error } = await admin.rpc('persist_care', {
      p_player: playerId,
      p_request_id: requestId,
      p_action: action,
      p_coin_delta: result.outcome.coins,
      p_performed_at: nowIso,
      p_expected_gauges_at: row.gauges_at,
      p_gauges: next.gauges,
      p_gauges_at: nowIso,
      p_care_points: next.carePoints,
      p_last_action: nowIso,
    });
    if (error) throw error;

    if (data === 'ok') {
      return json({ ok: true, status: 'ok', outcome: { action, coins: result.outcome.coins, grew: result.outcome.grew },
        state: await currentState(admin, playerId) });
    }
    if (data === 'duplicate') {
      return json({ ok: true, status: 'duplicate', state: await currentState(admin, playerId) });
    }
    if (data === 'no-pet') return json({ ok: false, reason: 'no-pet' }, 404);
    // 'conflict': 다른 요청이 먼저 반영됐다. 최신 스냅샷으로 다시 계산한다.
  }
  return json({ ok: false, reason: 'conflict' }, 409);
}

function parsePetForImport(raw: unknown): Pet | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const p = raw as Record<string, unknown>;
  if (typeof p.mbti !== 'string' || !(MBTI_CODES as readonly string[]).includes(p.mbti)) return null;
  if (typeof p.breedId !== 'string' || !breedById(p.breedId)) return null;
  if (typeof p.name !== 'string' || p.name.trim().length < 1 || p.name.length > 12) return null;
  const g = (p.gauges ?? {}) as Record<string, unknown>;
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? clampGauge(v) : 0);
  const carePoints = typeof p.carePoints === 'number' && Number.isFinite(p.carePoints) ? Math.max(0, Math.floor(p.carePoints)) : 0;
  const now = Date.now();
  return {
    id: 'import',
    mbti: p.mbti as Pet['mbti'],
    breedId: p.breedId,
    name: p.name.trim(),
    bornAt: typeof p.bornAt === 'number' ? p.bornAt : now,
    gauges: { satiety: num(g.satiety), affection: num(g.affection), vitality: num(g.vitality) },
    gaugesAt: now,
    carePoints,
    lastActionAt: {},
  };
}

async function handleImport(admin: SupabaseClient, playerId: string, body: Record<string, unknown>) {
  const requestId = body.requestId;
  if (typeof requestId !== 'string' || !UUID.test(requestId)) return json({ ok: false, reason: 'bad-request-id' }, 400);

  const st = (body.state ?? {}) as Record<string, unknown>;
  const pet = parsePetForImport(st.pet);
  if (!pet) return json({ ok: false, reason: 'bad-pet' }, 400);

  // 로컬 값은 고칠 수 있으므로 케어 포인트 기준 상한으로 코인을 깎는다.
  const coins = typeof st.coins === 'number' && Number.isFinite(st.coins) ? Math.max(0, Math.floor(st.coins)) : 0;
  const capped = capCoinsForMigration(stateFromPet(pet, coins));

  const { data, error } = await admin.rpc('import_local_save', {
    p_player: playerId,
    p_request_id: requestId,
    p_pet: {
      mbti: pet.mbti,
      breedId: pet.breedId,
      name: pet.name,
      bornAt: new Date(pet.bornAt).toISOString(),
      gauges: pet.gauges,
      gaugesAt: new Date(pet.gaugesAt).toISOString(),
      carePoints: pet.carePoints,
    },
    p_coins: capped.coins,
  });
  if (error) throw error;
  return json({ ok: true, status: data, state: await currentState(admin, playerId) });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ ok: false, reason: 'method' }, 405);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

  // 호출자 식별은 요청의 JWT로 한다. 서비스 키로는 사용자를 식별하지 않는다.
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
    auth: { persistSession: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  if (userError || !userData.user) return json({ ok: false, reason: 'unauthorized' }, 401);
  const playerId = userData.user.id;

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ ok: false, reason: 'bad-json' }, 400);
  }

  try {
    switch (body.op) {
      case 'load':
        return await handleLoad(admin, playerId);
      case 'care':
        return await handleCare(admin, playerId, body);
      case 'import':
        return await handleImport(admin, playerId, body);
      default:
        return json({ ok: false, reason: 'bad-op' }, 400);
    }
  } catch (e) {
    console.error('game function error', e instanceof Error ? e.message : e);
    return json({ ok: false, reason: 'server-error' }, 500);
  }
});
