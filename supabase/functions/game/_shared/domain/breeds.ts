// 생성물: scripts/sync-domain.mjs가 src/domain에서 복사했다. 직접 수정하지 말 것.
import type { Breed } from './types.ts';

/**
 * 선택 가능한 강아지 30종. 사용자는 이 목록에서 직접 고른다.
 * 특성치(0~100)는 게임 밸런스용 수치이며, 과학적 근거를 주장하지 않는다.
 * id는 저장 포맷의 키이므로 바꾸면 기존 강아지 데이터가 깨진다.
 */
export const BREED_CATALOG: readonly Breed[] = [
  {
    id: 'golden-retriever',
    name: '골든 리트리버',
    emoji: '🐕‍🦺',
    description: '밝고 다정한 성격. 사람과 노는 걸 좋아해요.',
    traits: { energy: 75, independence: 30, affection: 90, trainability: 80 },
  },
  {
    id: 'labrador-retriever',
    name: '래브라도 리트리버',
    emoji: '🦮',
    description: '온화하고 주변을 잘 챙기는 성격.',
    traits: { energy: 80, independence: 25, affection: 85, trainability: 90 },
  },
  {
    id: 'jack-russell-terrier',
    name: '잭 러셀 테리어',
    emoji: '🐩',
    description: '장난기 넘치고 에너지가 많은 성격.',
    traits: { energy: 90, independence: 60, affection: 55, trainability: 50 },
  },
  {
    id: 'doberman-pinscher',
    name: '도베르만 핀셔',
    emoji: '🐕',
    description: '카리스마 있고 목표 지향적인 리더 기질.',
    traits: { energy: 70, independence: 55, affection: 60, trainability: 85 },
  },
  {
    id: 'beagle',
    name: '비글',
    emoji: '🐶',
    description: '사교적이고 호기심 많은 분위기 메이커.',
    traits: { energy: 80, independence: 50, affection: 70, trainability: 45 },
  },
  {
    id: 'cocker-spaniel',
    name: '코카 스파니엘',
    emoji: '🐕',
    description: '배려심 많고 세심한 성격.',
    traits: { energy: 55, independence: 20, affection: 90, trainability: 75 },
  },
  {
    id: 'dalmatian',
    name: '달마시안',
    emoji: '🐆',
    description: '대담하고 활동적인 행동파.',
    traits: { energy: 95, independence: 60, affection: 55, trainability: 55 },
  },
  {
    id: 'german-shepherd',
    name: '저먼 셰퍼드',
    emoji: '🐕‍🦺',
    description: '책임감이 강하고 규칙을 잘 따르는 성격.',
    traits: { energy: 75, independence: 45, affection: 65, trainability: 95 },
  },
  {
    id: 'shiba-inu',
    name: '시바견',
    emoji: '🦊',
    description: '섬세하고 자기만의 세계가 뚜렷한 성격.',
    traits: { energy: 55, independence: 85, affection: 50, trainability: 40 },
  },
  {
    id: 'border-collie',
    name: '보더 콜리',
    emoji: '🐕',
    description: '관찰력이 뛰어나고 영리한 성격.',
    traits: { energy: 85, independence: 40, affection: 65, trainability: 95 },
  },
  {
    id: 'chow-chow',
    name: '차우차우',
    emoji: '🦁',
    description: '독립적이고 자기 페이스를 지키는 성격.',
    traits: { energy: 35, independence: 90, affection: 40, trainability: 35 },
  },
  {
    id: 'standard-poodle',
    name: '스탠다드 푸들',
    emoji: '🐩',
    description: '똑똑하고 전략적인 성격. 훈련을 즐겨요.',
    traits: { energy: 65, independence: 60, affection: 60, trainability: 90 },
  },
  {
    id: 'french-bulldog',
    name: '프렌치 불도그',
    emoji: '🐶',
    description: '느긋하고 감성적인 성격. 편안한 분위기를 좋아해요.',
    traits: { energy: 30, independence: 40, affection: 80, trainability: 55 },
  },
  {
    id: 'cavalier-king-charles-spaniel',
    name: '카발리에 킹 찰스 스패니얼',
    emoji: '🐕',
    description: '다정하고 헌신적인 성격.',
    traits: { energy: 45, independence: 15, affection: 95, trainability: 70 },
  },
  {
    id: 'great-pyrenees',
    name: '그레이트 피레니즈',
    emoji: '🐻',
    description: '듬직하고 믿음직한 성격.',
    traits: { energy: 40, independence: 60, affection: 60, trainability: 65 },
  },
  {
    id: 'whippet',
    name: '휘핏',
    emoji: '🐕',
    description: '조용하지만 달릴 땐 확실한 성격.',
    traits: { energy: 60, independence: 75, affection: 45, trainability: 50 },
  },
  {
    id: 'pomeranian',
    name: '포메라니안',
    emoji: '🐩',
    description: '작은 몸에 당당한 성격. 관심받는 걸 좋아해요.',
    traits: { energy: 65, independence: 45, affection: 80, trainability: 55 },
  },
  {
    id: 'maltese',
    name: '말티즈',
    emoji: '🐩',
    description: '활발하고 애교 많은 성격.',
    traits: { energy: 60, independence: 35, affection: 90, trainability: 50 },
  },
  {
    id: 'welsh-corgi',
    name: '웰시 코기',
    emoji: '🐶',
    description: '호기심 많고 활발한 성격. 뛰어다니는 걸 좋아해요.',
    traits: { energy: 85, independence: 40, affection: 75, trainability: 85 },
  },
  {
    id: 'dachshund',
    name: '닥스훈트',
    emoji: '🐕',
    description: '용감하고 고집 있는 성격. 집 지키기를 좋아해요.',
    traits: { energy: 60, independence: 70, affection: 60, trainability: 45 },
  },
  {
    id: 'bulldog',
    name: '불독',
    emoji: '🐶',
    description: '느긋하고 차분한 성격. 가족 곁을 좋아해요.',
    traits: { energy: 35, independence: 50, affection: 75, trainability: 40 },
  },
  {
    id: 'siberian-husky',
    name: '시베리안 허스키',
    emoji: '🐕',
    description: '활동적이고 함께 달리는 걸 좋아하는 성격.',
    traits: { energy: 90, independence: 75, affection: 55, trainability: 40 },
  },
  {
    id: 'samoyed',
    name: '사모예드',
    emoji: '🐕',
    description: '사교적이고 밝은 성격. 털이 풍성하고 친절해요.',
    traits: { energy: 75, independence: 40, affection: 85, trainability: 60 },
  },
  {
    id: 'yorkshire-terrier',
    name: '요크셔 테리어',
    emoji: '🐶',
    description: '자신감 넘치고 호기심 많은 성격.',
    traits: { energy: 60, independence: 65, affection: 55, trainability: 40 },
  },
  {
    id: 'chihuahua',
    name: '치와와',
    emoji: '🐶',
    description: '작지만 용감하고 한 사람에게 깊이 정을 줘요.',
    traits: { energy: 55, independence: 70, affection: 80, trainability: 35 },
  },
  {
    id: 'shih-tzu',
    name: '시추',
    emoji: '🐩',
    description: '얌전하고 애교 많은 성격.',
    traits: { energy: 40, independence: 35, affection: 90, trainability: 45 },
  },
  {
    id: 'boxer',
    name: '복서',
    emoji: '🐕',
    description: '에너지 넘치고 장난스러운 성격.',
    traits: { energy: 90, independence: 40, affection: 80, trainability: 70 },
  },
  {
    id: 'rottweiler',
    name: '로트와일러',
    emoji: '🐕',
    description: '든든하고 보호 본능이 강한 성격.',
    traits: { energy: 70, independence: 55, affection: 70, trainability: 85 },
  },
  {
    id: 'greyhound',
    name: '그레이하운드',
    emoji: '🐕',
    description: '조용하고 우아하며 온순한 성격.',
    traits: { energy: 60, independence: 80, affection: 50, trainability: 50 },
  },
  {
    id: 'bichon-frise',
    name: '비숑 프리제',
    emoji: '🐩',
    description: '명랑하고 사람을 좋아하는 성격.',
    traits: { energy: 65, independence: 30, affection: 85, trainability: 60 },
  },
];

export const BREEDS: Readonly<Record<string, Breed>> = Object.fromEntries(
  BREED_CATALOG.map((breed) => [breed.id, breed]),
);

export function breedById(id: string): Breed | null {
  return BREEDS[id] ?? null;
}

export const TRAIT_LABELS: Record<keyof Breed['traits'], string> = {
  energy: '에너지',
  independence: '독립성',
  affection: '애정도',
  trainability: '훈련성',
};
