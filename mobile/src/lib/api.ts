import AsyncStorage from '@react-native-async-storage/async-storage';

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'https://novastore-api.vercel.app/api'
).replace(/\/$/, '');

const TOKEN_KEY = 'ns_token';
const USER_KEY = 'ns_user';

export type User = {
  id: string;
  name: string;
  email: string;
  phone?: string;
  address?: string;
  city?: string;
  role: 'customer' | 'admin';
  isBlocked?: boolean;
};

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

let token = '';
let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function loadSession(): Promise<{ token: string; user: User | null }> {
  try {
    const [t, u] = await Promise.all([
      AsyncStorage.getItem(TOKEN_KEY),
      AsyncStorage.getItem(USER_KEY),
    ]);
    token = t || '';
    return { token, user: u ? (JSON.parse(u) as User) : null };
  } catch {
    return { token: '', user: null };
  }
}

export async function saveSession(newToken: string, user: User) {
  token = newToken;
  await AsyncStorage.multiSet([
    [TOKEN_KEY, newToken],
    [USER_KEY, JSON.stringify(user)],
  ]);
}

export async function saveUser(user: User) {
  await AsyncStorage.setItem(USER_KEY, JSON.stringify(user));
}

export async function clearSession() {
  token = '';
  await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined | null>;
};

export async function api<T = any>(path: string, opts: Options = {}): Promise<{ data: T; raw: any }> {
  const { method = 'GET', body, params } = opts;

  let url = `${API_URL}${path}`;
  if (params) {
    const qs = Object.entries(params)
      .filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== 'All')
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
      .join('&');
    if (qs) url += `?${qs}`;
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Could not connect to the server. Please check your internet connection.', 0);
  }

  let json: any = null;
  try {
    json = await response.json();
  } catch {
    /* empty or non-JSON response */
  }

  if (!response.ok || (json && json.success === false)) {
    if (response.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(
      json?.message || json?.error || `Request failed (${response.status}).`,
      response.status,
    );
  }

  return { data: json?.data as T, raw: json };
}

export const money = (n: number | string | undefined) =>
  `Rs. ${Number(n || 0).toLocaleString('en-PK')}`;
