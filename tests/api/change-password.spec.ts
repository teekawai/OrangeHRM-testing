import { test, expect } from '@playwright/test';
import { login, anonymous, expectInvalid, expectError } from '../helpers/api';
import { essSession } from '../helpers/fixtures';
import { admin, chars, data, save } from '../../test-data/data';

// API "Change password" - PUT /api/v2/pim/update-password
const API = 'api/v2/pim/update-password';


test('TC-UPW-01 Valid password change', async ({ request }) => {
  const res = await request.put(API, { data: { currentPassword: admin.password, newPassword: admin.newPassword } });
  expect(res.status()).toBe(200);
  const withNew = await login(admin.username, admin.newPassword);
  expect(withNew.location).not.toContain('/auth/login');
  expect((await login(admin.username, admin.password)).location).toContain('/auth/login');
  // Clean-up: the change ends the current session, so restore the original
  // password with the new session and save a new Admin session for the next tests
  const back = await withNew.ctx.put(API, { data: { currentPassword: admin.newPassword, newPassword: admin.password } });
  expect(back.status()).toBe(200);
  const again = await login(admin.username, admin.password);
  await again.ctx.storageState({ path: 'state/admin.json' });
});

test('TC-UPW-02 Wrong current password', async ({ request }) => {
  await expectInvalid(
    await request.put(API, { data: { currentPassword: 'Wrong@Ohrm2026', newPassword: admin.newPassword } }),
    'currentPassword',
  );
});

test('TC-UPW-03 New password breaks the policy', async ({ request }) => {
  await expectInvalid(await request.put(API, { data: { currentPassword: admin.password, newPassword: 'abc' } }), 'newPassword');
});

test('TC-UPW-04 New password has 65 characters', async ({ request }) => {
  await expectInvalid(
    await request.put(API, { data: { currentPassword: admin.password, newPassword: 'Aa1@' + chars(61, 'x') } }),
    'newPassword',
  );
});

test('TC-UPW-05 Missing newPassword', async ({ request }) => {
  await expectInvalid(await request.put(API, { data: { currentPassword: admin.password } }));
});

test('TC-UPW-06 Missing currentPassword', async ({ request }) => {
  await expectInvalid(await request.put(API, { data: { newPassword: admin.newPassword } }));
});

test('TC-UPW-07 Not logged in', async () => {
  const ctx = await anonymous();
  await expectError(
    await ctx.put(API, { data: { currentPassword: admin.password, newPassword: admin.newPassword } }),
    401,
    'Session expired',
  );
});

test('TC-UPW-08 ESS changes own password', async () => {
  const essCtx = await essSession();
  const newPassword = 'Ess#Ohrm2028';
  const res = await essCtx.put(API, { data: { currentPassword: data().essPassword, newPassword } });
  expect(res.status()).toBe(200);
  save({ essPassword: newPassword });
});
