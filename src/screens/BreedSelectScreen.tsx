import { useState } from 'react';
import { BREED_CATALOG } from '../domain/breeds';
import type { Breed } from '../domain/types';

interface BreedSelectScreenProps {
  onSelect: (breed: Breed) => void;
}

export function BreedSelectScreen({ onSelect }: BreedSelectScreenProps) {
  const [picked, setPicked] = useState<Breed | null>(null);

  return (
    <div className="screen select">
      <h2>함께할 강아지를 골라주세요</h2>
      <p className="sub">30가지 종 중 마음에 드는 친구를 고르세요. 고른 친구의 기질이 시작 스탯이 돼요.</p>

      <div className="breed-grid">
        {BREED_CATALOG.map((breed) => (
          <button
            key={breed.id}
            type="button"
            className="breed-btn"
            aria-pressed={picked?.id === breed.id}
            onClick={() => setPicked(breed)}
          >
            <span className="breed-emoji" aria-hidden="true">{breed.emoji}</span>
            <span className="breed-name">{breed.name}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="btn-primary"
        disabled={picked === null}
        onClick={() => picked && onSelect(picked)}
      >
        {picked ? `${picked.name} 고르기` : '강아지를 골라주세요'}
      </button>
    </div>
  );
}
