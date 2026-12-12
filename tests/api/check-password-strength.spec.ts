import { test, expect, APIRequestContext } from '@playwright/test';
import { anonymous, expectInvalid } from '../helpers/api';
import { strongPassword } from '../../test-data/data';

// API "Check password strength" - POST /api/v2/auth/public/validation/password (public API)
const API = 'api/v2/auth/public/validation/password';

const check = async (ctx: APIRequestContext, password: string) => {
  const res = await ctx.post(API, { data: { password } });
  expect(res.status()).toBe(200);
  const b = await res.json();
  return { messages: b.data.messages as string[], strength: b.meta.strength as number };
};

test('TC-PWD-01 Call without logging in', async () => {
  const ctx = await anonymous();
  const res = await ctx.post(API, { data: { password: 'Admin@Ohrm2026' } });
  expect(res.status()).toBe(200);
});

test('TC-PWD-02 Password meets all rules', async ({ request }) => {
  const r = await check(request, 'Admin@Ohrm2026');
  expect(r.messages).toEqual([]);
});

test('TC-PWD-03 Length 7 (below minimum)', async ({ request }) => {
  const r = await check(request, 'Ab@1xyz');
  expect(r.messages).toContain('Should have at least 8 characters');
});

test('TC-PWD-04 Length 8 (boundary)', async ({ request }) => {
  const r = await check(request, 'Ab@1xyzw');
  expect(r.messages).not.toContain('Should have at least 8 characters');
});

test('TC-PWD-05 Length 64 (boundary)', async ({ request }) => {
  const r = await check(request, strongPassword(64));
  expect(r.messages.some((m) => /64/.test(m))).toBe(false);
});

test('TC-PWD-06 Length 65 (above maximum)', async ({ request }) => {
  const r = await check(request, strongPassword(65));
  expect(r.messages.some((m) => /64/.test(m))).toBe(true);
});

test('TC-PWD-07 No uppercase letter', async ({ request }) => {
  const r = await check(request, 'admin@ohrm2026');
  expect(r.messages).toContain('Your password must contain minimum 1 upper-case letter');
});

test('TC-PWD-08 No lowercase letter', async ({ request }) => {
  const r = await check(request, 'ADMIN@OHRM2026');
  expect(r.messages.some((m) => /lower-case/i.test(m))).toBe(true);
});

test('TC-PWD-09 No digit', async ({ request }) => {
  const r = await check(request, 'Admin@Ohrm-Test');
  expect(r.messages.some((m) => /number/i.test(m))).toBe(true);
});

test('TC-PWD-10 No special character', async ({ request }) => {
  const r = await check(request, 'AdminOhrm2026');
  expect(r.messages.some((m) => /special character/i.test(m))).toBe(true);
});

test('TC-PWD-11 Contains a space', async ({ request }) => {
  const r = await check(request, 'Admin@ Ohrm2026');
  expect(r.messages.some((m) => /space/i.test(m))).toBe(true);
});

test('TC-PWD-12 Meets all rules but easy to guess', async ({ request }) => {
  const r = await check(request, 'Password1!');
  expect(r.messages).toHaveLength(1);
  expect(r.messages[0]).toMatch(/guess/i);
});

test('TC-PWD-13 Strength is capped when a rule is broken', async ({ request }) => {
  const r = await check(request, 'Correct-Horse-Battery-Staple-Quantum-Lantern');
  expect(r.messages.some((m) => /number/i.test(m))).toBe(true);
  expect(r.strength).toBeLessThanOrEqual(2);
});

test('TC-PWD-14 Missing password field', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: {} }));
});

test('TC-PWD-15 Extra field', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: { password: 'x', foo: 1 } }), 'foo');
});
