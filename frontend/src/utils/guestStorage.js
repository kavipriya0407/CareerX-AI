const LEGACY_GUEST_STORAGE_KEYS = ['careerx_guest_resume_v1'];
const GUEST_SESSION_STORAGE_KEY = 'careerx_guest_session_v2';

const removeMatchingKeys = (storage) => {
  if (!storage) return;
  try {
    for (const legacyKey of LEGACY_GUEST_STORAGE_KEYS) {
      storage.removeItem(legacyKey);
    }
    const keysToDelete = [];
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith('careerx_guest') && key !== GUEST_SESSION_STORAGE_KEY) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach((key) => storage.removeItem(key));
  } catch {
    // Ignore storage access errors in restricted browser contexts
  }
};

const clearGuestHttpCache = () => {
  if (typeof window === 'undefined' || !('caches' in window)) return;
  try {
    window.caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames.map(async (name) => {
            const cache = await window.caches.open(name);
            const requests = await cache.keys();
            await Promise.all(
              requests
                .filter((req) => req.url.includes('/resume/guest-analyze'))
                .map((req) => cache.delete(req))
            );
          })
        )
      )
      .catch(() => {});
  } catch {
    // Ignore CacheStorage errors
  }
};

/**
 * Remove any persistent/legacy guest resume data from localStorage,
 * stale sessionStorage keys, and browser HTTP caches without touching
 * registered-user authentication keys (`careerx_token`, `careerx_user`).
 */
export const purgeStaleGuestStorage = () => {
  if (typeof window === 'undefined') return;
  try {
    removeMatchingKeys(window.localStorage);
    // Also remove any guest session key erroneously left in localStorage
    window.localStorage?.removeItem(GUEST_SESSION_STORAGE_KEY);
  } catch {
    // Ignore localStorage restrictions
  }
  removeMatchingKeys(typeof window !== 'undefined' ? window.sessionStorage : null);
  clearGuestHttpCache();
};

/**
 * Clear all guest analysis state including the active tab's sessionStorage.
 * Used when signing in, signing out, or ending an authenticated session.
 */
export const clearGuestSessionStorage = () => {
  purgeStaleGuestStorage();
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.removeItem(GUEST_SESSION_STORAGE_KEY);
  } catch {
    // Ignore sessionStorage restrictions
  }
};

export const loadGuestSessionAnalysis = () => {
  purgeStaleGuestStorage();
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(GUEST_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      !parsed ||
      parsed.guest_mode !== true ||
      typeof parsed.filename !== 'string' ||
      typeof parsed.readiness_score !== 'number'
    ) {
      window.sessionStorage?.removeItem(GUEST_SESSION_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    try {
      window.sessionStorage?.removeItem(GUEST_SESSION_STORAGE_KEY);
    } catch {
      // Ignore cleanup errors
    }
    return null;
  }
};

export const saveGuestSessionAnalysis = (analysisPayload) => {
  purgeStaleGuestStorage();
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage?.setItem(
      GUEST_SESSION_STORAGE_KEY,
      JSON.stringify(analysisPayload)
    );
  } catch {
    // Ignore sessionStorage quota/access errors
  }
};
