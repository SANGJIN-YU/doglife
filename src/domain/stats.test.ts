import { describe, expect, it } from 'vitest';
import { BREEDS } from './breeds';
const breed = (id: string) => {
  const b = BREEDS[id];
  if (!b) throw new Error(`없는 견종: ${id}`);
  return b;
};

import { HOUR } from './balance';
import { clampGauge, decayRatesPerHour, gaugeStatus, projectGauges } from './stats';
import { createPet } from './game';

const T0 = 1_700_000_000_000;

describe('clampGauge', () => {
  it('0~100 범위로 자른다', () => {
    expect(clampGauge(-20)).toBe(0);
    expect(clampGauge(140)).toBe(100);
    expect(clampGauge(42)).toBe(42);
  });

  it('NaN은 최소값으로 떨어뜨린다', () => {
    expect(clampGauge(Number.NaN)).toBe(0);
  });
});

describe('decayRatesPerHour', () => {
  it('독립성이 높을수록 애정이 천천히 감소한다', () => {
    const base = { energy: 50, affection: 50, trainability: 50 };
    const independent = decayRatesPerHour({ ...base, independence: 90 });
    const clingy = decayRatesPerHour({ ...base, independence: 15 });
    expect(independent.affection).toBeLessThan(clingy.affection);
  });

  it('에너지가 높을수록 활력이 빨리 감소한다', () => {
    const base = { independence: 50, affection: 50, trainability: 50 };
    const active = decayRatesPerHour({ ...base, energy: 95 });
    const calm = decayRatesPerHour({ ...base, energy: 30 });
    expect(active.vitality).toBeGreaterThan(calm.vitality);
  });

  it('허기는 견종과 무관하게 같은 속도로 감소한다', () => {
    const a = decayRatesPerHour({ energy: 95, independence: 60, affection: 55, trainability: 55 });
    const b = decayRatesPerHour({ energy: 30, independence: 40, affection: 80, trainability: 55 });
    expect(a.satiety).toBe(b.satiety);
  });
});

describe('projectGauges', () => {
  it('경과 시간이 0이면 스냅샷을 그대로 돌려준다', () => {
    const pet = createPet('golden-retriever', '코코', T0);
    expect(projectGauges(pet, breed('golden-retriever').traits, T0)).toEqual(pet.gauges);
  });

  it('시간이 지나면 게이지가 감소한다', () => {
    const pet = createPet('golden-retriever', '코코', T0);
    const later = projectGauges(pet, breed('golden-retriever').traits, T0 + 3 * HOUR);
    expect(later.satiety).toBeLessThan(pet.gauges.satiety);
    expect(later.affection).toBeLessThan(pet.gauges.affection);
    expect(later.vitality).toBeLessThan(pet.gauges.vitality);
  });

  it('아무리 오래 방치해도 0 아래로 내려가지 않는다', () => {
    const pet = createPet('golden-retriever', '코코', T0);
    const abandoned = projectGauges(pet, breed('golden-retriever').traits, T0 + 1000 * HOUR);
    expect(abandoned).toEqual({ satiety: 0, affection: 0, vitality: 0 });
  });

  it('시계가 뒤로 가도 게이지가 회복되지 않는다', () => {
    const pet = createPet('golden-retriever', '코코', T0);
    expect(projectGauges(pet, breed('golden-retriever').traits, T0 - 10 * HOUR)).toEqual(pet.gauges);
  });

  it('같은 입력이면 항상 같은 값이 나온다 — 서버 재검증의 전제', () => {
    const pet = createPet('border-collie', '보리', T0);
    const at = T0 + 5 * HOUR;
    expect(projectGauges(pet, breed('border-collie').traits, at)).toEqual(
      projectGauges(pet, breed('border-collie').traits, at),
    );
  });
});

describe('gaugeStatus', () => {
  it('구간별 상태를 돌려준다', () => {
    expect(gaugeStatus(5)).toBe('critical');
    expect(gaugeStatus(25)).toBe('warning');
    expect(gaugeStatus(80)).toBe('normal');
  });
});
