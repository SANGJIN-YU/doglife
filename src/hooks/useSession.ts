import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { remoteEnabled, supabase } from '../data/supabase';

export type OAuthProvider = 'kakao' | 'google';

export interface UseSessionResult {
  /** 세션 확인이 끝났는지. 원격 모드가 꺼져 있으면 즉시 true. */
  ready: boolean;
  session: Session | null;
}

export function useSession(): UseSessionResult {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!remoteEnabled);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { ready, session };
}

/** 소셜 로그인을 시작한다. 성공하면 프로바이더 페이지로 이동했다가 돌아온다. */
export async function signInWith(provider: OAuthProvider): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.origin },
  });
}

/** 로그아웃한다. 로컬 캐시도 지워 다음 사용자에게 이전 강아지가 보이지 않게 한다. */
export async function signOut(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}
