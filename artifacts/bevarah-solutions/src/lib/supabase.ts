import { createClient } from '@supabase/supabase-js';

// Supabase Project Configuration - reads from environment variables with fallback
export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://xvkxieibogajqfkiqfnz.supabase.co';
export const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_TBbhzIeelCuQk6hGkoCo5g_IIrF3-P9';

// Direct Client-Side Supabase Connection (No backend API server required)
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

