import { useEffect, useState } from 'react';
import { CareScreen } from './screens/CareScreen';
import { IntroScreen } from './screens/IntroScreen';
import { LoginScreen } from './screens/LoginScreen';
import { MbtiSelectScreen } from './screens/MbtiSelectScreen';
import { RevealScreen } from './screens/RevealScreen';
import { useGame } from './hooks/useGame';
import { useNow } from './hooks/useNow';
import { useSession } from './hooks/useSession';
import { remoteEnabled } from './data/supabase';
import type { MbtiCode } from './domain/types';

type Onboarding =
  | { name: 'intro' }
  | { name: 'select' }
  | { name: 'reveal'; mbti: MbtiCode }
  | { name: 'login' };

/**
 * 로그인 후 돌아왔을 때 이어서 시작하기 위해 고른 유형과 이름을 잠시 보관한다.
 * 소셜 로그인은 페이지를 떠났다 돌아오므로 메모리 상태로는 유지되지 않는다.
 */
const PENDING_KEY = 'doglife.pendingStart';

function readPending(): { mbti: MbtiCode; name: string } | null {
  try {
    const raw = sessionStorage.getItem(PENDING_KEY);
    return raw ? (JSON.parse(raw) as { mbti: MbtiCode; name: string }) : null;
  } catch {
    return null;
  }
}

function writePending(value: { mbti: MbtiCode; name: string }) {
  try {
    sessionStorage.setItem(PENDING_KEY, JSON.stringify(value));
  } catch {
    // 저장이 막혀 있으면 로그인 후 처음부터 다시 고르게 된다.
  }
}

function clearPending() {
  try {
    sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // 무시
  }
}

export function App() {
  const { ready, session } = useSession();
  const signedIn = session !== null;
  const game = useGame({ remote: remoteEnabled, signedIn });
  const [onboarding, setOnboarding] = useState<Onboarding>({ name: 'intro' });
  const now = useNow();

  // 로그인 복귀 후 대기 중이던 시작을 실행한다. 동기화가 끝난 뒤에만 실행해 상태가 덮이지 않게 한다.
  useEffect(() => {
    if (!remoteEnabled || !signedIn || !game.synced || game.state.pet) return;
    const pending = readPending();
    if (!pending) return;
    clearPending();
    void game.startRaising(pending.mbti, pending.name).then((ok) => {
      if (!ok) setOnboarding({ name: 'login' });
    });
    // startRaising은 상태에 따라 바뀌지만 이 효과는 동기화 완료 시점에 한 번만 돌면 된다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, game.synced]);

  if (!game.loaded || !ready) {
    return (
      <div className="stage">
        <div className="screen loading">불러오는 중…</div>
      </div>
    );
  }

  if (remoteEnabled && signedIn && !game.synced) {
    return (
      <div className="stage">
        <div className="screen loading">강아지를 불러오는 중…</div>
      </div>
    );
  }

  // 원격 모드에서는 로그인해야 강아지가 보인다. 기기에만 있던 로컬 강아지는 로그인 시 이관된다.
  const showCare = game.state.pet !== null && (!remoteEnabled || signedIn);

  function handleReset() {
    game.reset();
    setOnboarding({ name: 'intro' });
  }

  async function handleStart(name: string, mbti: MbtiCode) {
    if (remoteEnabled && !signedIn) {
      writePending({ mbti, name });
      setOnboarding({ name: 'login' });
      return;
    }
    const ok = await game.startRaising(mbti, name);
    if (!ok) setOnboarding({ name: 'login' });
  }

  return (
    <div className="stage">
      {showCare && game.state.pet ? (
        <CareScreen
          pet={game.state.pet}
          coins={game.state.coins}
          now={now}
          remote={game.remote}
          onCare={game.care}
          onReset={handleReset}
        />
      ) : onboarding.name === 'intro' ? (
        <IntroScreen onStart={() => setOnboarding({ name: 'select' })} />
      ) : onboarding.name === 'select' ? (
        <MbtiSelectScreen onSelect={(mbti) => setOnboarding({ name: 'reveal', mbti })} />
      ) : onboarding.name === 'login' ? (
        <LoginScreen onBack={() => setOnboarding({ name: 'intro' })} />
      ) : (
        <RevealScreen
          mbti={onboarding.mbti}
          onStartRaising={(name) => void handleStart(name, onboarding.mbti)}
          onBack={() => setOnboarding({ name: 'select' })}
        />
      )}
    </div>
  );
}
