import { useCallback, useEffect, useRef, useState } from 'react';
import { gameRepository } from '../data';
import { callGame } from '../data/gameApi';
import { applyCareAction, createInitialState, createPet, resolveBreed } from '../domain/game';
import { stageForCarePoints } from '../domain/growth';
import type { CareActionResult } from '../domain/game';
import type { CareActionKey, GameState, MbtiCode } from '../domain/types';

/** 화면이 받는 케어 결과. 네트워크·서버 사유도 같은 형태로 다룬다. */
export type CareResponse =
  | CareActionResult
  | { ok: false; reason: 'network' | 'conflict' | 'server' };

export interface UseGameResult {
  /** 로컬 세이브와 서버 상태 중 현재 화면에 쓸 값을 읽었는지 */
  loaded: boolean;
  /** true면 서버가 진실이다. 로컬 저장·초기화를 쓰지 않는다. */
  remote: boolean;
  /** 원격 모드에서 서버 상태 동기화가 끝났는지. 끝나기 전에는 시작 요청을 보내지 않는다. */
  synced: boolean;
  state: GameState;
  /** 원격 모드에서 세션이 있어야 시작할 수 있다. 호출부가 로그인 게이트를 먼저 띄운다. */
  startRaising: (mbti: MbtiCode, name: string) => Promise<boolean>;
  care: (action: CareActionKey) => Promise<CareResponse>;
  /** 로컬 모드 전용. 원격 모드에서는 아무것도 하지 않는다(서버 데이터 보호). */
  reset: () => void;
}

interface Options {
  /** 원격 모드 사용 여부(Supabase 설정 존재). */
  remote: boolean;
  /** 로그인 세션. null이면 원격 모드라도 시작하지 않는다. */
  signedIn: boolean;
}

/**
 * 게임 상태 훅. 로컬 모드는 기존과 같고, 원격 모드는 서버 응답으로 상태를 덮어쓴다.
 * 상태 전이 규칙은 로컬에서도 서버에서도 domain/에 있고, 여기서는 배선만 한다.
 */
export function useGame({ remote, signedIn }: Options): UseGameResult {
  const [state, setState] = useState<GameState | null>(null);
  const [synced, setSynced] = useState(!remote);
  const syncedRef = useRef(false);

  // 로컬 세이브 읽기 (로컬 모드 또는 원격 모드의 캐시 시작점)
  useEffect(() => {
    let cancelled = false;
    void gameRepository.load().then((loaded) => {
      if (!cancelled && state === null) setState(loaded ?? createInitialState());
    });
    return () => {
      cancelled = true;
    };
    // 최초 1회만 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 로컬 모드: 상태가 바뀔 때마다 저장
  useEffect(() => {
    if (!remote && state) void gameRepository.save(state);
  }, [remote, state]);

  // 원격 모드: 로그인되면 서버 상태를 받아온다. 로컬에 강아지가 있고 서버에 없으면 1회 이관한다.
  useEffect(() => {
    if (!remote || !signedIn || state === null || syncedRef.current) return;
    syncedRef.current = true;
    void (async () => {
      if (state.pet) {
        await callGame({
          op: 'import',
          requestId: crypto.randomUUID(),
          state: { pet: state.pet, coins: state.coins },
        });
      }
      const loaded = await callGame({ op: 'load' });
      if (loaded.ok) {
        setState(loaded.state);
        await gameRepository.clear();
        setSynced(true);
      } else {
        // 실패하면 다음 렌더에서 다시 시도한다. 동기화 전에는 시작 요청을 막는다.
        syncedRef.current = false;
      }
    })();
  }, [remote, signedIn, state]);

  const startRaising = useCallback(
    async (mbti: MbtiCode, name: string): Promise<boolean> => {
      const base = state ?? createInitialState();
      const pet = createPet(mbti, name, Date.now());
      if (!remote) {
        setState({ ...base, pet });
        return true;
      }
      if (!signedIn) return false;
      const res = await callGame({
        op: 'import',
        requestId: crypto.randomUUID(),
        state: { pet, coins: 0 },
      });
      if (!res.ok) return false;
      setState(res.state);
      return true;
    },
    [state, remote, signedIn],
  );

  const care = useCallback(
    async (action: CareActionKey): Promise<CareResponse> => {
      if (!state) return { ok: false, reason: 'no-pet' };

      if (!remote) {
        const result = applyCareAction(state, action, Date.now(), crypto.randomUUID());
        if (result.ok) setState(result.state);
        return result;
      }

      // 원격: 요청 id는 한 번 만들어 재시도에도 그대로 쓴다(서버 멱등성 키).
      const requestId = crypto.randomUUID();
      const res = await callGame({ op: 'care', requestId, action });
      if (!res.ok) {
        if (res.reason === 'cooldown') {
          return { ok: false, reason: 'cooldown', retryAfterMs: res.retryAfterMs ?? 0 };
        }
        if (res.reason === 'no-pet' || res.reason === 'unknown-breed' || res.reason === 'duplicate') {
          return { ok: false, reason: res.reason === 'duplicate' ? 'duplicate' : 'no-pet' };
        }
        if (res.reason === 'network') return { ok: false, reason: 'network' };
        return { ok: false, reason: 'conflict' };
      }

      setState(res.state);
      const pet = res.state.pet;
      const breed = pet ? resolveBreed(pet) : null;
      const stage = pet ? stageForCarePoints(pet.carePoints) : null;
      if (res.status === 'duplicate' || !res.outcome || !stage || !breed) {
        // 이미 반영된 요청이다. 화면에는 현재 상태만 보여주면 된다.
        return {
          ok: true,
          state: res.state,
          outcome: { action, gaugeDeltas: {}, coins: 0, stage: stage ?? stageForCarePoints(0), grew: false },
        };
      }
      return {
        ok: true,
        state: res.state,
        outcome: { action, gaugeDeltas: {}, coins: res.outcome.coins, stage, grew: res.outcome.grew },
      };
    },
    [state, remote],
  );

  const reset = useCallback(() => {
    if (remote) return;
    setState(createInitialState());
    void gameRepository.clear();
  }, [remote]);

  return {
    loaded: state !== null,
    remote,
    synced,
    state: state ?? createInitialState(),
    startRaising,
    care,
    reset,
  };
}
