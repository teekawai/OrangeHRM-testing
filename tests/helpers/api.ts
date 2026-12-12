import { APIRequestContext, APIResponse, request as pwRequest, expect } from '@playwright/test';

export const BASE_URL = 'http://localhost:8080/web/index.php/';

/** Reads the hidden CSRF token from the login page (prop :token of <auth-login>). */
export async function getCsrfToken(ctx: APIRequestContext): Promise<string> {
  const html = await (await ctx.get('auth/login')).text();
  const m = html.match(/:token="&quot;([^&]+)&quot;"/);
  if (!m) throw new Error('CSRF token not found on the login page: ');
  return m[1];
}

/** Reads the error message shown on the login page after a failed login. */
export async function getLoginError(ctx: APIRequestContext): Promise<string | null> {
  const html = await (await ctx.get('auth/login')).text();
  const m = html.match(/:error="([^"]*)"/);
  if (!m) return null;
  const json = m[1].replace(/&quot;/g, '"');
  try {
    return JSON.parse(json)?.message ?? null;
  } catch {
    return null;
  }
}

export type LoginResult = { ctx: APIRequestContext; res: APIResponse; location: string; error: string | null };

/**
 * Sends POST /auth/validate the same way the login form does.
 * maxRedirects: 0 keeps the 302 response so that its Location can be checked.
 */
export async function login(
  username: string,
  password: string,
  token?: string,
): Promise<LoginResult> {
  const ctx = await pwRequest.newContext({ baseURL: BASE_URL, storageState: { cookies: [], origins: [] } });
  const csrf = token ?? (await getCsrfToken(ctx));
  const res = await ctx.post('auth/validate', {
    form: { _token: csrf, username, password },
    maxRedirects: 0,
  });
  // The Location header can be relative (e.g. changeWeakPassword/...), so resolve it
  const raw = res.headers()['location'] ?? '';
  const location = raw ? new URL(raw, BASE_URL + 'auth/validate').href : '';
  const error = location.endsWith('/auth/login') ? await getLoginError(ctx) : null;
  return { ctx, res, location, error };
}

/** Returns a request context logged in as the given user (fails the test if login fails). */
export async function loggedIn(username: string, password: string): Promise<APIRequestContext> {
  const r = await login(username, password);
  expect(r.location, `login of ${username}`).not.toContain('/auth/login');
  return r.ctx;
}

/** A request context without any session cookie. */
export async function anonymous(): Promise<APIRequestContext> {
  return pwRequest.newContext({ baseURL: BASE_URL, storageState: { cookies: [], origins: [] } });
}

export async function body(res: APIResponse): Promise<any> {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Checks a validation error: status 422, message and (optionally) the invalid parameter. */
export async function expectInvalid(res: APIResponse, param?: string, message = 'Invalid Parameter') {
  expect(res.status()).toBe(422);
  const b = await body(res);
  expect(b.error.message).toBe(message);
  if (param) expect(b.error.data.invalidParamKeys).toContain(param);
}

export async function expectError(res: APIResponse, status: number, message?: string) {
  expect(res.status()).toBe(status);
  if (message) {
    const b = await body(res);
    expect(b.error.message).toBe(message);
  }
}
