const rawApiBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const rawWsBase = (import.meta.env.VITE_WS_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawApiBase;

export function getWsUrl(matchId = 'demo', since = 0) {
  if (rawWsBase) {
    const base = rawWsBase.endsWith('/ws') ? rawWsBase : `${rawWsBase}/ws`;
    return `${base}?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
  }
  if (rawApiBase) {
    const converted = rawApiBase.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:');
    return `${converted}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${encodeURIComponent(since)}`;
}

const TOKEN_KEY = 'krikbuzz_token';

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredToken(token) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors (private mode)
  }
}

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function apiRequest(path, { method = 'GET', body, token, signal } = {}) {
  const authToken = token !== undefined ? token : getStoredToken();
  const headers = {
    Accept: 'application/json',
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || 'Unexpected response format' };
  }

  if (!response.ok) {
    throw new ApiError(
      data?.error || `Request failed (${response.status})`,
      response.status,
      data?.code || 'API_ERROR',
      data?.details
    );
  }

  return data;
}
