import { test, expect } from '@playwright/test';
import { login, expectInvalid, expectError } from '../helpers/api';
import { ensureDeletedUser } from '../helpers/fixtures';
import { data, ess, save } from '../../test-data/data';

// API "View and edit system user" - GET / PUT /api/v2/admin/users/{id}
const url = (id: number | string) => `api/v2/admin/users/${id}`;


const essBody = (over: Record<string, unknown> = {}) => ({
  username: ess.username,
  userRoleId: data().essRoleId,
  empNumber: data().essEmpNumber,
  status: true,
  changePassword: false,
  password: '', // the edit form always sends the password field
  ...over,
});

test('TC-USR-17 Disable a user', async ({ request }) => {
  const res = await request.put(url(data().essUserId!), { data: essBody({ status: false }) });
  expect(res.status()).toBe(200);
  expect((await res.json()).data.status).toBe(false);
  const r = await login(ess.username, data().essPassword!);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('Account disabled');
});

test('TC-USR-18 Change password through edit', async ({ request }) => {
  // status: true enables the user again so that the new password can be used to log in
  const res = await request.put(url(data().essUserId!), {
    data: essBody({ changePassword: true, password: ess.newPassword }),
  });
  expect(res.status()).toBe(200);
  save({ essPassword: ess.newPassword });
  const r = await login(ess.username, ess.newPassword);
  expect(r.location).not.toContain('/auth/login');
});

test('TC-USR-19 Keep own username', async ({ request }) => {
  const res = await request.put(url(data().essUserId!), { data: essBody() });
  expect(res.status()).toBe(200);
  expect((await res.json()).data.userName).toBe(ess.username);
});

test('TC-USR-20 Rename to the username of another user', async ({ request }) => {
  await expectInvalid(await request.put(url(data().essUserId!), { data: essBody({ username: 'Admin' }) }), 'username');
});

test('TC-USR-29 changePassword true with a weak password', async ({ request }) => {
  await expectInvalid(
    await request.put(url(data().essUserId!), { data: essBody({ changePassword: true, password: 'abc' }) }),
    'password',
  );
});

test('TC-USR-22 Id does not exist', async ({ request }) => {
  await expectError(await request.get(url(99999)), 404);
  await expectError(await request.put(url(99999), { data: essBody({ username: 'nobody99' }) }), 404);
});

test('TC-USR-23 Id is 0', async ({ request }) => {
  await expectInvalid(await request.get(url(0)), 'id');
});

test('TC-USR-24 Get a deleted user', async ({ request }) => {
  const deleted = await ensureDeletedUser(request);
  await expectError(await request.get(url(deleted.id)), 404);
});
