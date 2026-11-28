// 생성물: scripts/sync-domain.mjs가 src/domain에서 복사했다. 직접 수정하지 말 것.
import { breedById } from './breeds.ts';
import { CARE_ACTIONS, CARE_ACTION_ORDER, CARE_POINTS_PER_ACTION, INITIAL_SATIETY } from './balance.ts';
import { stageForCarePoints } from './growth.ts';
import { clampGauge, projectGauges } from './stats.ts';
import type {
  Breed,
  CareActionKey,
  GameState,
  GaugeKey,
  Gauges,
  GrowthStage,
  LedgerEntry,
  Pet,
} from './types.ts';

/** 저장 포맷 버전. 구조가 바뀌면 올리고 마이그레이션을 추가한다. */
export const STATE_VERSION = 1;

/**
 * 로컬에 보관하는 원장 길이 상한. Phase B에서는 서버가 전체 원장을 갖고
 * 클라이언트는 최근 내역만 캐시하므로, 지금부터 잘라도 설계가 어긋나지 않는다.
 */
export const LEDGER_LIMIT = 200;

export function createInitialState(): GameState {
  return { version: STATE_VERSION, pet: null, coins: 0, ledger: [] };
}

/**
 * 고른 견종의 특성치를 초기 게이지로 삼는다.
 * 허기만은 대응되는 특성이 없어 고정값에서 시작한다.
 */
export function createPet(breedId: string, name: string, now: number): Pet {
  const breed = breedById(breedId);
  if (!breed) throw new Error(`알 수 없는 견종: ${breedId}`);
  return {
    id: `${breed.id}-${now}`,
    breedId: breed.id,
    name: name.trim() || breed.name,
    bornAt: now,
    gauges: {
      satiety: INITIAL_SATIETY,
      affection: clampGauge(breed.traits.affection),
      vitality: clampGauge(breed.traits.energy),
    },
    gaugesAt: now,
    carePoints: 0,
    lastActionAt: {},
  };
}

export function resolveBreed(pet: Pet): Breed | null {
  return breedById(pet.breedId);
}

/** 남은 쿨다운(ms). 0이면 지금 실행할 수 있다. */
export function cooldownRemaining(pet: Pet, action: CareActionKey, now: number): number {
  const last = pet.lastActionAt[action];
  if (last === undefined) return 0;
  const elapsed = now - last;
  // 시계가 뒤로 간 경우 쿨다운이 영원히 안 풀리지 않도록 경과를 0으로 본다.
  if (elapsed < 0) return CARE_ACTIONS[action].cooldownMs;
  return Math.max(0, CARE_ACTIONS[action].cooldownMs - elapsed);
}

export interface CareOutcome {
  action: CareActionKey;
  /** 실제로 적용된 게이지 증감 (상한/하한 클램프 반영 전 값) */
  gaugeDeltas: Partial<Gauges>;
  coins: number;
  stage: GrowthStage;
  /** 이번 행동으로 성장 단계가 올라갔는지 */
  grew: boolean;
}

export type CareActionResult =
  | { ok: true; state: GameState; outcome: CareOutcome }
  | { ok: false; reason: 'no-pet' | 'unknown-breed' | 'duplicate' }
  | { ok: false; reason: 'cooldown'; retryAfterMs: number };

/**
 * 케어 행동을 적용한 새 상태를 만든다. 입력을 변경하지 않는 순수 함수이며,
 * 무작위성·시계 참조가 없어 같은 입력이면 항상 같은 결과가 나온다.
 *
 * requestId는 클라이언트가 행동마다 새로 만드는 UUID(멱등성 키)다. 네트워크 재시도로
 * 같은 요청이 두 번 도달해도 원장 항목 id가 같아지므로 DB unique 제약에서 한 번만 적립된다.
 * 시각으로 id를 만들면 재시도마다 id가 달라져 이중 적립을 막을 수 없다.
 */
export function applyCareAction(
  state: GameState,
  action: CareActionKey,
  now: number,
  requestId: string,
): CareActionResult {
  const pet = state.pet;
  if (!pet) return { ok: false, reason: 'no-pet' };

  // 같은 요청이 이미 반영됐다면 상태를 바꾸지 않는다.
  if (state.ledger.some((entry) => entry.id === requestId)) {
    return { ok: false, reason: 'duplicate' };
  }

  const breed = resolveBreed(pet);
  if (!breed) return { ok: false, reason: 'unknown-breed' };

  const retryAfterMs = cooldownRemaining(pet, action, now);
  if (retryAfterMs > 0) return { ok: false, reason: 'cooldown', retryAfterMs };

  const spec = CARE_ACTIONS[action];
  const projected = projectGauges(pet, breed.traits, now);

  const deltas: Partial<Gauges> = { ...spec.base };
  if (spec.traitBonus) {
    const { gauge, trait, max } = spec.traitBonus;
    const bonus = (max * breed.traits[trait]) / 100;
    deltas[gauge] = (deltas[gauge] ?? 0) + bonus;
  }

  const gauges: Gauges = { ...projected };
  for (const key of Object.keys(deltas) as GaugeKey[]) {
    gauges[key] = clampGauge(gauges[key] + (deltas[key] ?? 0));
  }

  const carePoints = pet.carePoints + CARE_POINTS_PER_ACTION;
  const previousStage = stageForCarePoints(pet.carePoints);
  const stage = stageForCarePoints(carePoints);

  const nextPet: Pet = {
    ...pet,
    gauges,
    gaugesAt: now,
    carePoints,
    lastActionAt: { ...pet.lastActionAt, [action]: now },
  };

  const entry: LedgerEntry = {
    id: requestId,
    at: now,
    action,
    coinDelta: spec.coins,
  };

  return {
    ok: true,
    state: {
      ...state,
      pet: nextPet,
      coins: state.coins + spec.coins,
      ledger: [...state.ledger, entry].slice(-LEDGER_LIMIT),
    },
    outcome: {
      action,
      gaugeDeltas: deltas,
      coins: spec.coins,
      stage,
      grew: stage.key !== previousStage.key,
    },
  };
}

/** 행동 1회로 지급될 수 있는 코인의 최댓값. */
export const MAX_COINS_PER_ACTION = Math.max(...CARE_ACTION_ORDER.map((action) => CARE_ACTIONS[action].coins));

/**
 * 로그인 시 로컬 세이브를 서버로 올릴 때의 코인 검증.
 * 로컬 저장값은 사용자가 고칠 수 있으므로, 케어 포인트로 계산한 이론상 최대 적립액을 넘는 코인은 깎는다.
 * 원장은 가져오지 않고 서버가 migration 항목 하나로 기록한다.
 */
export function capCoinsForMigration(state: GameState): GameState {
  if (!state.pet) return { ...state, coins: 0, ledger: [] };
  const ceiling = state.pet.carePoints * MAX_COINS_PER_ACTION;
  return { ...state, coins: Math.min(state.coins, ceiling), ledger: [] };
}
