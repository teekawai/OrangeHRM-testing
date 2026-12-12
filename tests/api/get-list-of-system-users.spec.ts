import { test, expect } from '@playwright/test';
import { anonymous, expectInvalid, expectError } from '../helpers/api';
import { essSession } from '../helpers/fixtures';
import { data } from '../../test-data/data';

// API "Get list of system users" - GET /api/v2/admin/users
const API = 'api/v2/admin/users';

test('TC-USR-13 List all users as Admin', async ({ request }) => {
  const res = await request.get(API, { params: { limit: 0 } });
  expect(res.status()).toBe(200);
  const b = await res.json();
  expect(b.meta.total).toBe(b.data.length);
  expect(b.data.every((u: any) => u.deleted === false)).toBe(true);
});

test('TC-USR-14 Filter by username', async ({ request }) => {
  const res = await request.get(API, { params: { username: 'Admin' } });
  expect(res.status()).toBe(200);
  const b = await res.json();
  expect(b.data.map((u: any) => u.userName)).toEqual(['Admin']);
});

test('TC-USR-15 Filter by role and status', async ({ request }) => {
  const res = await request.get(API, { params: { userRoleId: data().essRoleId!, status: 'true', limit: 0 } });
  expect(res.status()).toBe(200);
  const b = await res.json();
  expect(b.data.length).toBeGreaterThan(0);
  expect(b.data.every((u: any) => u.userRole.id === data().essRoleId && u.status === true)).toBe(true);
});

test('TC-USR-16 Invalid sort field or negative limit', async ({ request }) => {
  await expectInvalid(await request.get(API, { params: { sortField: 'u.password' } }));
  await expectInvalid(await request.get(API, { params: { limit: -1 } }));
});

test('TC-USR-30 Call as ESS', async () => {
  const essCtx = await essSession();
  await expectError(await essCtx.get(API), 403, 'Unauthorized');
});

test('TC-USR-31 Call without logging in', async () => {
  const ctx = await anonymous();
  await expectError(await ctx.get(API), 401, 'Session expired');
});
