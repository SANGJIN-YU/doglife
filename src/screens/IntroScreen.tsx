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
        <p>당신과 반대 기질을 가진 강아지를 찾아드려요. 내가 부족한 부분을 채워주는 짝꿍을 직접 키워 보세요.</p>
      </div>
      <button type="button" className="btn-primary" onClick={onStart}>
        내 MBTI로 찾기
      </button>
    </div>
  );
}
