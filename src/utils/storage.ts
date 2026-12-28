const KEY_PREFIX = 'briefready:';

export const STORAGE_KEYS = {
  SESSION_ONLY: `${KEY_PREFIX}session-only`,
  DRAFT_TEXT: `${KEY_PREFIX}draft-text`,
  LAST_REVIEW: `${KEY_PREFIX}last-review`,
  BRIEF_EDITS: `${KEY_PREFIX}brief-edits`,
  CHECKLIST_STATE: `${KEY_PREFIX}checklist-state`,
  QUESTIONS_STATE: `${KEY_PREFIX}questions-state`,
} as const;

const memoryStore = new Map<string, string>();
let sessionOnlyState: boolean | null = null;

function getBrowserLocalStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    return window.localStorage;
  } catch {
    return null;
  }
}

export function isStorageAvailable(): boolean {
  const storage = getBrowserLocalStorage();
  if (!storage) {
    return false;
  }
  const probeKey = `${KEY_PREFIX}__probe__`;
  try {
    storage.setItem(probeKey, '1');
    storage.removeItem(probeKey);
    return true;
  } catch {
    return false;
  }
}

export function isSessionOnly(): boolean {
  if (sessionOnlyState !== null) {
    return sessionOnlyState;
  }
  const storage = getBrowserLocalStorage();
  if (storage) {
    try {
      const raw = storage.getItem(STORAGE_KEYS.SESSION_ONLY);
      if (raw !== null) {
        sessionOnlyState = raw === 'true';
        return sessionOnlyState;
      }
    } catch {
      // Fall back to in-memory store
    }
  }
  sessionOnlyState = memoryStore.get(STORAGE_KEYS.SESSION_ONLY) === 'true';
  return sessionOnlyState;
}

function removePersistedAppData(): void {
  const storage = getBrowserLocalStorage();
  if (!storage) {
    return;
  }
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(KEY_PREFIX) && key !== STORAGE_KEYS.SESSION_ONLY) {
        keysToRemove.push(key);
      }
    }
    for (const key of keysToRemove) {
      storage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}

export function setSessionOnly(enabled: boolean): void {
  sessionOnlyState = enabled;
  const serialized = enabled ? 'true' : 'false';
  memoryStore.set(STORAGE_KEYS.SESSION_ONLY, serialized);

  const storage = getBrowserLocalStorage();
  if (storage) {
    try {
      storage.setItem(STORAGE_KEYS.SESSION_ONLY, serialized);
    } catch {
      // Fall back to in-memory flag only
    }
  }

  if (enabled) {
    removePersistedAppData();
  }
}

export function getItem(key: string): string | null {
  if (isSessionOnly()) {
    return memoryStore.get(key) ?? null;
  }
  const storage = getBrowserLocalStorage();
  if (storage) {
    try {
      const value = storage.getItem(key);
      if (value !== null) {
        memoryStore.set(key, value);
      } else {
        memoryStore.delete(key);
      }
      return value;
    } catch {
      // Fall back to in-memory store
    }
  }
  return memoryStore.get(key) ?? null;
}

export function setItem(key: string, value: string): void {
  memoryStore.set(key, value);
  if (isSessionOnly()) {
    return;
  }
  const storage = getBrowserLocalStorage();
  if (storage) {
    try {
      storage.setItem(key, value);
    } catch {
      // Keep value in memory fallback when quota/security error occurs
    }
  }
}

export function removeItem(key: string): void {
  memoryStore.delete(key);
  const storage = getBrowserLocalStorage();
  if (storage) {
    try {
      storage.removeItem(key);
    } catch {
      // Ignore storage removal errors
    }
  }
}

export function clearAllData(): void {
  memoryStore.clear();
  sessionOnlyState = false;

  const storage = getBrowserLocalStorage();
  if (storage) {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && key.startsWith(KEY_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    } catch {
      // Ignore storage clear errors
    }
  }
}
