import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { GameState } from '../domain/types';

/** Edge Function 'game'의 응답. 실패 응답도 본문으로 사유를 준다(409 쿨다운 등). */
export type GameResponse =
  | { ok: true; status?: 'ok' | 'duplicate' | 'exists'; state: GameState; outcome?: { action: string; coins: number; grew: boolean } }
  | { ok: false; reason: string; retryAfterMs?: number };

/**
 * 서버 호출. 네트워크 실패는 { ok:false, reason:'network' }로 돌려준다.
 * 예외를 던지지 않으므로 호출부는 결과 객체만 보면 된다.
 */
export async function callGame(body: Record<string, unknown>): Promise<GameResponse> {
  if (!supabase) return { ok: false, reason: 'network' };
  try {
    const { data, error } = await supabase.functions.invoke<GameResponse>('game', { body });
    if (error) {
      if (error instanceof FunctionsHttpError) {
        const payload = (await error.context.json().catch(() => null)) as GameResponse | null;
        return payload ?? { ok: false, reason: 'server' };
      }
      return { ok: false, reason: 'network' };
    }
    return data ?? { ok: false, reason: 'server' };
  } catch {
    return { ok: false, reason: 'network' };
  }
}
