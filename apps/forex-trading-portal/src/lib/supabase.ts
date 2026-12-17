import { createClient } from '@supabase/supabase-js';

// Retry only safe Supabase Auth requests when the browser reports a transient
// network failure. Never retry wallet, trading, or other write requests.
const authNetworkFetch: typeof fetch = Object.assign(async (input: RequestInfo | URL, init?: RequestInit) => {
  const requestUrl = input instanceof Request ? input.url : String(input);
  const isAuthRequest = ['/auth/v1/token', '/auth/v1/user', '/auth/v1/health'].some(path => requestUrl.includes(path));
  if (!isAuthRequest) return fetch(input, init);

  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await fetch(input instanceof Request ? input.clone() : input, init);
      if (attempt < 2 && [502, 503, 504].includes(response.status)) {
        await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
  }

  console.error('BIGBULLS Supabase Auth connection failed after retries:', lastError);
  throw new TypeError(
    "Secure login server could not be reached after 3 attempts. Check the device's internet connection, disable VPN or ad-blocking DNS temporarily, and retry.",
  );
}, { preconnect: fetch.preconnect.bind(fetch) });

// Public Supabase publishable key only. Never put service-role credentials in the APK.
export const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL || 'https://ztiiyulusburxjkpcfxu.supabase.co',
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_5hDwqvbcUHeSJdXFHf9ugw_VPYGN4J_',
  {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    global: { fetch: authNetworkFetch },
  },
);
