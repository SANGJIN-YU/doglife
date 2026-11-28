import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase 클라이언트. 환경변수가 없으면 null이고, 앱은 로컬 저장 모드로 동작한다.
 * 개발 중 프로젝트 없이도 화면을 볼 수 있어야 하므로 이 분기를 유지한다.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      })
    : null;

export const remoteEnabled = supabase !== null;
