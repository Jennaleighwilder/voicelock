/**
 * VoiceLock - Client-side auth
 * Shared auth check and fetch helpers
 */

const API = window.location.origin;

async function fetchWithAuth(url, options = {}) {
  return fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...options.headers
    }
  });
}

async function getCurrentUser() {
  try {
    const res = await fetchWithAuth(`${API}/api/auth/me`);
    if (res.ok) {
      const data = await res.json();
      return data.user;
    }
    return null;
  } catch {
    return null;
  }
}

async function requireAuth(redirectTo = 'login.html') {
  const user = await getCurrentUser();
  if (!user) {
    window.location.href = redirectTo + '?redirect=' + encodeURIComponent(window.location.pathname + window.location.search);
    return null;
  }
  return user;
}

async function logout() {
  try {
    await fetchWithAuth(`${API}/api/auth/logout`, { method: 'POST' });
  } catch (_) {}
  window.location.href = 'index.html';
}
