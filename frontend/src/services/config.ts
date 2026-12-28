const DEFAULT_ENGINE_URL = (import.meta.env.VITE_ENGINE_URL as string | undefined) || 'http://127.0.0.1:8000';
const DEFAULT_WS_URL = (import.meta.env.VITE_WS_URL as string | undefined) || '';

const STORAGE_KEYS = {
  engineUrl: 'gesturex_engine_url',
  token: 'gesturex_pair_token',
  tokenExpiry: 'gesturex_pair_expiry',
  theme: 'gesturex_theme',
  accent: 'gesturex_accent',
  animations: 'gesturex_animations',
};

export function getEngineUrl(): string {
  try {
    return (localStorage.getItem(STORAGE_KEYS.engineUrl) || DEFAULT_ENGINE_URL).replace(/\/+$/, '');
  } catch {
    return DEFAULT_ENGINE_URL.replace(/\/+$/, '');
  }
}

export function setEngineUrl(url: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.engineUrl, url.trim().replace(/\/+$/, ''));
  } catch {
    // ignore storage errors
  }
}

export function getWsUrl(token: string): string {
  let savedCustomUrl = '';
  try {
    savedCustomUrl = (localStorage.getItem(STORAGE_KEYS.engineUrl) || '').trim();
  } catch {
    savedCustomUrl = '';
  }
  const base =
    !savedCustomUrl && DEFAULT_WS_URL
      ? DEFAULT_WS_URL.replace(/\/+$/, '')
      : `${getEngineUrl().replace(/^http/i, 'ws')}/ws/gesture`;
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}token=${encodeURIComponent(token)}`;
}

export function getSavedToken(): string | null {
  try {
    const token = sessionStorage.getItem(STORAGE_KEYS.token);
    const exp = sessionStorage.getItem(STORAGE_KEYS.tokenExpiry);
    if (!token) return null;
    if (exp && new Date(exp).getTime() <= Date.now()) {
      clearSavedToken();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function saveToken(token: string, expiresAt: string): void {
  try {
    sessionStorage.setItem(STORAGE_KEYS.token, token);
    sessionStorage.setItem(STORAGE_KEYS.tokenExpiry, expiresAt);
  } catch {
    // ignore
  }
}

export function clearSavedToken(): void {
  try {
    sessionStorage.removeItem(STORAGE_KEYS.token);
    sessionStorage.removeItem(STORAGE_KEYS.tokenExpiry);
  } catch {
    // ignore
  }
}

export function getCameraStreamUrl(mode: 'raw' | 'annotated' | 'landmarks', token: string | null): string {
  const params = new URLSearchParams({ mode });
  if (token) params.set('token', token);
  return `${getEngineUrl()}/api/camera/stream?${params.toString()}`;
}

export function getUiPrefs() {
  try {
    return {
      theme: (localStorage.getItem(STORAGE_KEYS.theme) as 'dark' | 'light') || 'dark',
      accent: (localStorage.getItem(STORAGE_KEYS.accent) as 'cyan' | 'purple' | 'blue') || 'cyan',
      animationIntensity:
        (localStorage.getItem(STORAGE_KEYS.animations) as 'full' | 'subtle' | 'minimal') || 'full',
    };
  } catch {
    return { theme: 'dark' as const, accent: 'cyan' as const, animationIntensity: 'full' as const };
  }
}

export function saveUiPrefs(prefs: {
  theme: 'dark' | 'light';
  accent: 'cyan' | 'purple' | 'blue';
  animationIntensity: 'full' | 'subtle' | 'minimal';
}) {
  try {
    localStorage.setItem(STORAGE_KEYS.theme, prefs.theme);
    localStorage.setItem(STORAGE_KEYS.accent, prefs.accent);
    localStorage.setItem(STORAGE_KEYS.animations, prefs.animationIntensity);
  } catch {
    // ignore
  }
}
