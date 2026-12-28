const STORAGE_KEY = 'preppilot_gemini_api_key';
const CHANGE_EVENT = 'preppilot:gemini-key-changed';

export interface StoredGeminiKey {
  key: string;
  remember: boolean;
}

export function getStoredGeminiKey(): StoredGeminiKey {
  try {
    const sessionVal = window.sessionStorage.getItem(STORAGE_KEY);
    if (sessionVal) {
      return { key: sessionVal.trim(), remember: false };
    }
    const localVal = window.localStorage.getItem(STORAGE_KEY);
    if (localVal) {
      return { key: localVal.trim(), remember: true };
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return { key: '', remember: false };
}

export function getActiveGeminiApiKey(): string {
  return getStoredGeminiKey().key;
}

export function saveGeminiApiKey(apiKey: string, remember: boolean): void {
  const trimmed = apiKey.trim();
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(STORAGE_KEY);
    if (trimmed) {
      const target = remember ? window.localStorage : window.sessionStorage;
      target.setItem(STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function clearGeminiApiKey(): void {
  saveGeminiApiKey('', false);
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 6)}••••••${trimmed.slice(-4)}`;
}

export function subscribeGeminiKeyChange(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}
