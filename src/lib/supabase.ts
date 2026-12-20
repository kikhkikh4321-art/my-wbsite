import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  SUPABASE_CONFIGURED,
  SUPABASE_PUBLIC_KEY,
  SUPABASE_URL,
} from '../config/supabase';

export const supabase: SupabaseClient | null = SUPABASE_CONFIGURED
  ? createClient(SUPABASE_URL, SUPABASE_PUBLIC_KEY, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;
