import { describe, expect, it } from 'vitest';
import { BREED_CATALOG, breedById } from './breeds';

describe('견종 목록', () => {
  it('30종이다', () => {
    expect(BREED_CATALOG).toHaveLength(30);
  });

  it('id가 모두 다르다', () => {
    expect(new Set(BREED_CATALOG.map((b) => b.id)).size).toBe(30);
  });

  it('특성치는 0~100 범위다', () => {
    for (const b of BREED_CATALOG) {
      for (const v of Object.values(b.traits)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(100);
      }
    }
  });

  it('id로 견종을 찾는다', () => {
    expect(breedById('beagle')?.name).toBe('비글');
    expect(breedById('없는견종')).toBeNull();
  });
});
