// 생성물: scripts/sync-domain.mjs가 src/domain에서 복사했다. 직접 수정하지 말 것.
import type { Breed, MbtiCode } from './types.ts';

/** 반대 유형. 네 글자를 모두 뒤집는다. 두 번 적용하면 원래 유형이 된다. */
export function complementOf(mbti: MbtiCode): MbtiCode {
  const flip: Record<string, string> = { E: 'I', I: 'E', S: 'N', N: 'S', T: 'F', F: 'T', J: 'P', P: 'J' };
  return Array.from(mbti, (c) => flip[c] ?? c).join('') as MbtiCode;
}

/**
 * MBTI 16유형 ↔ 16견종 1:1 매핑. 사용자 유형에는 반대 유형(E↔I, S↔N, T↔F, J↔P)의 강아지가 짝지어진다.
 * 키는 사용자의 MBTI이고, 값은 그 사람을 보완하는 견종이다.
 * 견종명·설명·특성치는 prototype/mbti-dog-match.html의 BREED_MATCH를 그대로 옮긴 것이다.
 *
 * 이 매칭은 재미로 보는 콘텐츠이며 과학적 근거를 주장하지 않는다.
 */
export const BREEDS: Record<MbtiCode, Breed> = {
  ENFP: {
    id: 'great-pyrenees',
    name: '그레이트 피레니즈',
    emoji: '🐻',
    description: '차분하고 믿음직한 성격. 당신의 즉흥적인 에너지를 안정적으로 받쳐주고, 지칠 때 곁을 지켜줘요.',
    traits: { energy: 40, independence: 60, affection: 60, trainability: 65 },
  },
  ENFJ: {
    id: 'whippet',
    name: '휘핏',
    emoji: '🐕',
    description: '혼자만의 시간을 존중하는 쿨한 성격. 사람을 너무 많이 챙기느라 지친 당신에게 적당한 거리를 알려줘요.',
    traits: { energy: 60, independence: 75, affection: 45, trainability: 50 },
  },
  ENTP: {
    id: 'cavalier-king-charles-spaniel',
    name: '카발리에 킹 찰스 스패니얼',
    emoji: '🐕',
    description: '다정하고 헌신적인 성격. 끝없이 떠오르는 아이디어 대신, 안정된 애정으로 당신을 채워줘요.',
    traits: { energy: 45, independence: 15, affection: 95, trainability: 70 },
  },
  ENTJ: {
    id: 'french-bulldog',
    name: '프렌치 불도그',
    emoji: '🐶',
    description: '느긋하고 감성적인 성격. 목표를 향해 달리는 당신에게 잠시 멈춰 여유를 느끼는 법을 가르쳐줘요.',
    traits: { energy: 30, independence: 40, affection: 80, trainability: 55 },
  },
  ESFP: {
    id: 'standard-poodle',
    name: '스탠다드 푸들',
    emoji: '🐩',
    description: '똑똑하고 계획적인 성격. 즉흥적인 당신 곁에서 일을 차분히 정리해 주는 든든한 참모예요.',
    traits: { energy: 65, independence: 60, affection: 60, trainability: 90 },
  },
  ESFJ: {
    id: 'chow-chow',
    name: '차우차우',
    emoji: '🦁',
    description: '독립적이고 자기 페이스를 지키는 성격. 남의 눈치를 보는 당신에게 자기만의 시간을 알려줘요.',
    traits: { energy: 35, independence: 90, affection: 40, trainability: 35 },
  },
  ESTP: {
    id: 'border-collie',
    name: '보더 콜리',
    emoji: '🐕',
    description: '깊이 생각하고 신중한 성격. 순간의 행동이 앞서는 당신에게 방향을 잡아주는 나침반이에요.',
    traits: { energy: 85, independence: 40, affection: 65, trainability: 95 },
  },
  ESTJ: {
    id: 'shiba-inu',
    name: '시바견',
    emoji: '🦊',
    description: '섬세하고 자기만의 세계가 뚜렷한 성격. 원칙이 단단한 당신의 마음을 부드럽게 풀어줘요.',
    traits: { energy: 55, independence: 85, affection: 50, trainability: 40 },
  },
  INFP: {
    id: 'german-shepherd',
    name: '저먼 셰퍼드',
    emoji: '🐕‍🦺',
    description: '책임감 있고 체계적인 성격. 머릿속 세계를 현실의 루틴으로 옮기도록 함께 이끌어줘요.',
    traits: { energy: 75, independence: 45, affection: 65, trainability: 95 },
  },
  INFJ: {
    id: 'dalmatian',
    name: '달마시안',
    emoji: '🐆',
    description: '대담하고 활동적인 성격. 혼자 깊이 빠져드는 당신을 밖으로 끌어내 몸으로 즐기게 해줘요.',
    traits: { energy: 95, independence: 60, affection: 55, trainability: 55 },
  },
  INTP: {
    id: 'cocker-spaniel',
    name: '코카 스파니엘',
    emoji: '🐕',
    description: '다정하고 배려 깊은 성격. 생각에 빠져 놓치기 쉬운 사람의 마음을 챙기도록 도와줘요.',
    traits: { energy: 55, independence: 20, affection: 90, trainability: 75 },
  },
  INTJ: {
    id: 'beagle',
    name: '비글',
    emoji: '🐶',
    description: '사교적이고 즉흥적인 분위기 메이커. 계획 밖에 있는 즐거움을 알려주는 친구예요.',
    traits: { energy: 80, independence: 50, affection: 70, trainability: 45 },
  },
  ISFP: {
    id: 'doberman-pinscher',
    name: '도베르만 핀셔',
    emoji: '🐕',
    description: '카리스마 있고 목표 지향적인 성격. 망설이는 당신에게 한 걸음 내디딜 용기를 줘요.',
    traits: { energy: 70, independence: 55, affection: 60, trainability: 85 },
  },
  ISFJ: {
    id: 'jack-russell-terrier',
    name: '잭 러셀 테리어',
    emoji: '🐩',
    description: '끊임없이 호기심 많고 장난기 넘치는 성격. 익숙한 하루에 새로운 재미를 더해줘요.',
    traits: { energy: 90, independence: 60, affection: 55, trainability: 50 },
  },
  ISTJ: {
    id: 'golden-retriever',
    name: '골든 리트리버',
    emoji: '🐕‍🦺',
    description: '밝고 사교적인 성격. 원칙을 잠시 내려놓고 사람과 새로운 경험을 즐기도록 이끌어줘요.',
    traits: { energy: 75, independence: 30, affection: 90, trainability: 80 },
  },
  ISTP: {
    id: 'labrador-retriever',
    name: '래브라도 리트리버',
    emoji: '🦮',
    description: '온화하게 주변을 챙기는 성격. 혼자 해결하려는 당신에게 함께 나누는 법을 알려줘요.',
    traits: { energy: 80, independence: 25, affection: 85, trainability: 90 },
  },
};

const BREEDS_BY_ID: ReadonlyMap<string, Breed> = new Map(
  Object.values(BREEDS).map((breed) => [breed.id, breed]),
);

export function breedForMbti(mbti: MbtiCode): Breed {
  return BREEDS[mbti];
}

/** 저장된 breedId를 견종으로 되돌린다. 알 수 없는 id는 null. */
export function breedById(id: string): Breed | null {
  return BREEDS_BY_ID.get(id) ?? null;
}

export const TRAIT_LABELS: Record<keyof Breed['traits'], string> = {
  energy: '에너지',
  independence: '독립성',
  affection: '애정도',
  trainability: '훈련성',
};
