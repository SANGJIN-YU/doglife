import { signInWith } from '../hooks/useSession';

interface LoginScreenProps {
  onBack: () => void;
}

/**
 * 키우기 시작 전에 거치는 로그인 게이트. 강아지 데이터가 기기에만 있으면 잃을 수 있으므로
 * 소셜 계정에 묶은 뒤에 시작한다.
 */
export function LoginScreen({ onBack }: LoginScreenProps) {
  return (
    <div className="screen login">
      <h2>계정으로 이어서 키워요</h2>
      <p className="sub">
        강아지는 계정에 저장돼요. 기기를 바꾸거나 앱 데이터를 지워도 그대로 남아 있어요.
      </p>

      <div className="login-buttons">
        <button type="button" className="btn-kakao" onClick={() => void signInWith('kakao')}>
          카카오로 계속하기
        </button>
        <button type="button" className="btn-google" onClick={() => void signInWith('google')}>
          구글로 계속하기
        </button>
      </div>

      <button type="button" className="link-button" onClick={onBack}>
        돌아가기
      </button>
    </div>
  );
}
