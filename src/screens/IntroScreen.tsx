interface IntroScreenProps {
  onStart: () => void;
}

export function IntroScreen({ onStart }: IntroScreenProps) {
  return (
    <div className="screen intro">
      <div>
        <div className="eyebrow">MBTI × DOG MATCHING</div>
        <h1>
          나를 채워줄
          <br />
          강아지 찾기
        </h1>
        <p>30가지 강아지 중 함께할 친구를 골라 보세요. 고른 친구의 기질이 그대로 시작 스탯이 돼요.</p>
      </div>
      <button type="button" className="btn-primary" onClick={onStart}>
        내 MBTI로 찾기
      </button>
    </div>
  );
}
