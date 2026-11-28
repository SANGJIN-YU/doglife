import { describe, expect, it } from 'vitest';
import { CARE_ACTIONS, HOUR, MINUTE } from './balance';
import { BREEDS, complementOf } from './breeds';
import {
  applyCareAction,
  capCoinsForMigration,
  cooldownRemaining,
  createInitialState,
  createPet,
  LEDGER_LIMIT,
  MAX_COINS_PER_ACTION,
} from './game';
import type { CareActionKey, GameState, MbtiCode } from './types';

const T0 = 1_700_000_000_000;

function stateWithPet(mbti: Parameters<typeof createPet>[0] = 'ENFP', now = T0): GameState {
  return { ...createInitialState(), pet: createPet(mbti, '코코', now) };
}

/** 요청마다 다른 id를 붙여 쿨다운을 피해가며 같은 행동을 n번 반복한다. */
function repeat(state: GameState, action: CareActionKey, times: number, startAt: number): GameState {
  let current = state;
  let at = startAt;
  for (let i = 0; i < times; i += 1) {
    const result = applyCareAction(current, action, at, `req-${i}`);
    if (!result.ok) throw new Error(`행동 실패: ${result.reason}`);
    current = result.state;
    at += CARE_ACTIONS[action].cooldownMs;
  }
  return current;
}

describe('createPet', () => {
  it('견종 특성치를 초기 게이지로 삼는다', () => {
    const pet = createPet('ISFJ', '보리', T0);
    expect(pet.gauges.affection).toBe(BREEDS.ISFJ.traits.affection);
    expect(pet.gauges.vitality).toBe(BREEDS.ISFJ.traits.energy);
  });

  it('이름이 비어 있으면 견종명을 쓴다', () => {
    expect(createPet('ENFP', '   ', T0).name).toBe(BREEDS.ENFP.name);
  });

  it('쿨다운 없이 시작한다', () => {
    const pet = createPet('ENFP', '코코', T0);
    expect(cooldownRemaining(pet, 'feed', T0)).toBe(0);
  });
});

describe('applyCareAction', () => {
  it('강아지가 없으면 거절한다', () => {
    const result = applyCareAction(createInitialState(), 'feed', T0, 'r1');
    expect(result).toEqual({ ok: false, reason: 'no-pet' });
  });

  it('밥주기가 허기를 채우고 코인을 지급한다', () => {
    const result = applyCareAction(stateWithPet(), 'feed', T0, 'r1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.pet!.gauges.satiety).toBeGreaterThan(80);
    expect(result.state.coins).toBe(CARE_ACTIONS.feed.coins);
    expect(result.state.ledger).toHaveLength(1);
  });

  it('산책은 활력을 채우는 대신 허기를 소모한다', () => {
    const before = stateWithPet();
    const result = applyCareAction(before, 'walk', T0, 'r1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.pet!.gauges.vitality).toBeGreaterThan(before.pet!.gauges.vitality);
    expect(result.state.pet!.gauges.satiety).toBeLessThan(before.pet!.gauges.satiety);
  });

  it('애정도가 높은 견종일수록 쓰다듬기 획득량이 크다', () => {
    const at = T0 + 12 * HOUR;
    // 특성치가 가장 높은 유형과 가장 낮은 유형을 골라 비교한다(매칭 표가 바뀌어도 유효하도록).
    const codes = Object.keys(BREEDS) as MbtiCode[];
    const sorted = [...codes].sort((a, b) => BREEDS[a].traits.affection - BREEDS[b].traits.affection);
    const aloofCode = sorted[0]!;
    const warmCode = sorted[sorted.length - 1]!;
    const warm = applyCareAction(stateWithPet(warmCode), 'pet', at, 'r1');
    const aloof = applyCareAction(stateWithPet(aloofCode), 'pet', at, 'r1');
    expect(warm.ok && aloof.ok).toBe(true);
    if (!warm.ok || !aloof.ok) return;
    expect(warm.outcome.gaugeDeltas.affection!).toBeGreaterThan(aloof.outcome.gaugeDeltas.affection!);
  });

  it('쿨다운 중에는 남은 시간과 함께 거절한다', () => {
    const first = applyCareAction(stateWithPet(), 'feed', T0, 'r1');
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const tooSoon = applyCareAction(first.state, 'feed', T0 + MINUTE, 'r2');
    expect(tooSoon.ok).toBe(false);
    if (tooSoon.ok || tooSoon.reason !== 'cooldown') throw new Error('쿨다운으로 거절되어야 한다');
    expect(tooSoon.retryAfterMs).toBe(CARE_ACTIONS.feed.cooldownMs - MINUTE);
  });

  it('쿨다운이 끝나면 다시 실행할 수 있다', () => {
    const first = applyCareAction(stateWithPet(), 'feed', T0, 'r1');
    if (!first.ok) throw new Error('첫 행동은 성공해야 한다');
    const again = applyCareAction(first.state, 'feed', T0 + CARE_ACTIONS.feed.cooldownMs, 'r2');
    expect(again.ok).toBe(true);
  });

  it('한 행동의 쿨다운이 다른 행동을 막지 않는다', () => {
    const fed = applyCareAction(stateWithPet(), 'feed', T0, 'r1');
    if (!fed.ok) throw new Error('밥주기는 성공해야 한다');
    expect(applyCareAction(fed.state, 'pet', T0, 'r2').ok).toBe(true);
  });

  it('행동 전에 경과 시간만큼 게이지를 먼저 감소시킨다', () => {
    const state = stateWithPet();
    const result = applyCareAction(state, 'pet', T0 + 10 * HOUR, 'r1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.pet!.gauges.affection).toBeLessThan(state.pet!.gauges.affection);
  });

  it('게이지가 100을 넘지 않는다', () => {
    const state = repeat(stateWithPet(), 'feed', 5, T0);
    expect(state.pet!.gauges.satiety).toBeLessThanOrEqual(100);
  });

  it('입력 상태를 변경하지 않는다', () => {
    const before = stateWithPet();
    const snapshot = structuredClone(before);
    applyCareAction(before, 'feed', T0, 'r1');
    expect(before).toEqual(snapshot);
  });

  it('같은 입력이면 같은 결과가 나온다 — 서버 재검증의 전제', () => {
    const state = stateWithPet();
    const a = applyCareAction(state, 'walk', T0 + HOUR, 'r1');
    const b = applyCareAction(state, 'walk', T0 + HOUR, 'r1');
    expect(a).toEqual(b);
  });

  it('원장 항목 id는 요청 id를 그대로 쓴다', () => {
    const result = applyCareAction(stateWithPet(), 'pet', T0, 'req-abc');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.ledger[0]!.id).toBe('req-abc');
  });

  it('같은 요청 id가 다시 오면 적립하지 않는다 — 네트워크 재시도 방지', () => {
    const first = applyCareAction(stateWithPet(), 'feed', T0, 'same-request');
    if (!first.ok) throw new Error('첫 요청은 성공해야 한다');

    // 재시도는 시각이 달라도 같은 requestId로 온다. 쿨다운보다 먼저 중복으로 걸러져야 한다.
    const retry = applyCareAction(first.state, 'feed', T0 + 5 * MINUTE, 'same-request');
    expect(retry).toEqual({ ok: false, reason: 'duplicate' });
    expect(first.state.coins).toBe(CARE_ACTIONS.feed.coins);
  });

  it('요청 id가 다르면 같은 행동이라도 각각 적립한다', () => {
    const state = repeat(stateWithPet(), 'pet', 3, T0);
    expect(state.coins).toBe(3 * CARE_ACTIONS.pet.coins);
  });

  it('코인 합계가 원장 합계와 일치한다', () => {
    const state = repeat(stateWithPet(), 'pet', 8, T0);
    const sum = state.ledger.reduce((total, entry) => total + entry.coinDelta, 0);
    expect(state.coins).toBe(sum);
  });

  it('원장은 상한을 넘지 않는다', () => {
    const state = repeat(stateWithPet(), 'pet', LEDGER_LIMIT + 20, T0);
    expect(state.ledger).toHaveLength(LEDGER_LIMIT);
    expect(state.coins).toBe((LEDGER_LIMIT + 20) * CARE_ACTIONS.pet.coins);
  });
});

describe('성장', () => {
  it('케어 포인트가 쌓이면 단계가 올라간다', () => {
    const state = repeat(stateWithPet(), 'pet', 9, T0);
    const result = applyCareAction(state, 'pet', T0 + 9 * CARE_ACTIONS.pet.cooldownMs, 'r-last');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.outcome.grew).toBe(true);
    expect(result.outcome.stage.key).toBe('adolescent');
  });

  it('단계가 그대로면 성장 플래그가 서지 않는다', () => {
    const result = applyCareAction(stateWithPet(), 'pet', T0, 'r1');
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.outcome.grew).toBe(false);
  });
});

describe('capCoinsForMigration', () => {
  it('케어 포인트로 계산한 이론상 최대치를 넘는 코인을 깎는다', () => {
    const state = { ...repeat(stateWithPet(), 'pet', 2, T0), coins: 9999 };
    const capped = capCoinsForMigration(state);
    expect(capped.coins).toBe(2 * MAX_COINS_PER_ACTION);
    expect(capped.ledger).toEqual([]);
  });

  it('정상 범위 안의 코인은 그대로 둔다', () => {
    const state = { ...repeat(stateWithPet(), 'pet', 4, T0) };
    expect(capCoinsForMigration(state).coins).toBe(state.coins);
  });

  it('강아지가 없으면 코인도 0이 된다', () => {
    expect(capCoinsForMigration({ ...createInitialState(), coins: 50 }).coins).toBe(0);
  });
});

describe('반대 유형 매칭', () => {
  it('네 글자를 모두 뒤집는다', () => {
    expect(complementOf('ENFP')).toBe('ISTJ');
    expect(complementOf('ESFP')).toBe('INTJ');
  });

  it('두 번 적용하면 원래 유형이 된다', () => {
    for (const code of Object.keys(BREEDS) as MbtiCode[]) {
      expect(complementOf(complementOf(code))).toBe(code);
    }
  });

  it('사용자 유형에 반대 유형 견종이 매칭된다', () => {
    expect(BREEDS.ENFP.id).toBe('great-pyrenees');
    expect(BREEDS.ENFP.name).toBe('그레이트 피레니즈');
  });

  it('16개 유형이 서로 다른 견종을 받는다', () => {
    const ids = new Set(Object.values(BREEDS).map((b) => b.id));
    expect(ids.size).toBe(16);
  });
});
