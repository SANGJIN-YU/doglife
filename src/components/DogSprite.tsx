import type { CSSProperties } from 'react';
import type { CareActionKey } from '../domain/types';

export type DogMood = 'happy' | 'neutral' | 'sad';

interface DogSpriteProps {
  /** 방금 실행한 케어 행동. 해당 애니메이션을 한 번 재생한다. */
  action: CareActionKey | null;
  /** 털색 팔레트를 고르는 키. 같은 견종은 항상 같은 색이 된다. */
  breedId: string;
  /** 보이는 이름(접근성용) */
  label: string;
  mood: DogMood;
}

interface Palette {
  coat: string;
  shade: string;
  marking: string;
}

/** 견종별 털색. 토큰(tokens.css)의 coat 팔레트와 같은 값을 쓴다. */
const PALETTES: readonly Palette[] = [
  { coat: '#E9B96E', shade: '#CE9748', marking: '#FFF4E4' }, // 골드
  { coat: '#F5E3C8', shade: '#E0C6A0', marking: '#FFFFFF' }, // 크림
  { coat: '#A9744F', shade: '#855739', marking: '#F5E3C8' }, // 브라운
  { coat: '#B9BDC1', shade: '#949AA0', marking: '#FFF4E4' }, // 그레이
  { coat: '#E9A178', shade: '#CD8058', marking: '#FFF4E4' }, // 살구
  { coat: '#5C5A57', shade: '#444240', marking: '#E9E4DA' }, // 차콜
];

function paletteFor(breedId: string): Palette {
  let hash = 0;
  for (const ch of breedId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTES[hash % PALETTES.length] as Palette;
}

const ACTION_CLASS: Record<CareActionKey, string> = {
  feed: 'is-eat',
  walk: 'is-walk',
  pet: 'is-pet',
};

const BUBBLE: Record<CareActionKey, string> = {
  feed: '🍚',
  walk: '🐾',
  pet: '❤️',
};

/**
 * 전신 강아지. 240 x 240 좌표계에 몸통, 네 다리, 꼬리, 머리를 모두 그린다.
 * 동작은 CSS 클래스로만 바꾼다. 같은 강아지라도 행동마다 움직임이 달라진다.
 */
export function DogSprite({ action, breedId, label, mood }: DogSpriteProps) {
  const p = paletteFor(breedId);
  const actionClass = action ? ACTION_CLASS[action] : '';

  return (
    <div className="pet-stage">
      <svg
        className={`dog-svg dog ${actionClass}`}
        data-mood={mood === 'sad' ? 'sad' : undefined}
        viewBox="0 0 240 240"
        role="img"
        aria-label={label}
        style={
          {
            '--dog-coat': p.coat,
            '--dog-coat-shade': p.shade,
            '--dog-marking': p.marking,
          } as CSSProperties
        }
      >
        {/* 꼬리: 몸통 뒤에서 흔들린다 */}
        <g className="dog-tail">
          <path d="M168 150 Q198 132 190 102" stroke="var(--dog-coat-shade)" strokeWidth="14" strokeLinecap="round" fill="none" />
        </g>

        {/* 뒷다리(어두운 쪽) */}
        <rect className="leg leg-b" x="86" y="186" width="22" height="40" rx="11" fill="var(--dog-coat-shade)" />
        <rect className="leg leg-b" x="132" y="186" width="22" height="40" rx="11" fill="var(--dog-coat-shade)" />

        {/* 앞다리 */}
        <rect className="leg leg-a" x="72" y="190" width="26" height="44" rx="13" fill="var(--dog-coat)" />
        <rect className="leg leg-a" x="142" y="190" width="26" height="44" rx="13" fill="var(--dog-coat)" />

        {/* 몸통과 배 */}
        <ellipse cx="120" cy="158" rx="64" ry="54" fill="var(--dog-coat)" />
        <ellipse cx="120" cy="170" rx="34" ry="30" fill="var(--dog-marking)" />

        {/* 머리 그룹: 먹기·쓰다듬기 동작의 대상 */}
        <g className="dog-head">
          <ellipse cx="72" cy="92" rx="20" ry="36" fill="var(--dog-coat-shade)" transform="rotate(12 72 92)" />
          <ellipse cx="168" cy="92" rx="20" ry="36" fill="var(--dog-coat-shade)" transform="rotate(-12 168 92)" />
          <ellipse cx="120" cy="88" rx="56" ry="50" fill="var(--dog-coat)" />
          <ellipse cx="120" cy="110" rx="28" ry="20" fill="var(--dog-marking)" />
          <ellipse cx="120" cy="102" rx="9" ry="7" fill="var(--dog-ink, #2A2620)" />
          <circle cx="98" cy="84" r="6" fill="#2A2620" />
          <circle cx="142" cy="84" r="6" fill="#2A2620" />
          <path d="M112 118 Q120 126 128 118" stroke="#2A2620" strokeWidth="3" strokeLinecap="round" fill="none" />
        </g>
      </svg>

      {action && (
        <span className="action-bubble" aria-hidden="true">
          {BUBBLE[action]}
        </span>
      )}
    </div>
  );
}
