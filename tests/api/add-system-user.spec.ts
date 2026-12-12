import { test, expect } from '@playwright/test';
import { expectInvalid, expectError } from '../helpers/api';
import { createEmployee, ensureDeletedUser, essSession } from '../helpers/fixtures';
import { chars, data, ess, save } from '../../test-data/data';

// API "Add system user" - POST /api/v2/admin/users
const API = 'api/v2/admin/users';


// Body of a valid request; each test changes one field
let spareEmp = 0;
const valid = (over: Record<string, unknown> = {}) => ({
  username: `user${Date.now() % 100000000}`,
  password: ess.password,
  userRoleId: data().essRoleId,
  empNumber: spareEmp,
  status: true,
  ...over,
});

test.beforeAll(async ({ request }) => {
  spareEmp = await createEmployee(request, 'Spare', 'Employee');
});

test('TC-USR-01 Create a valid ESS user', async ({ request }) => {
  const res = await request.post(API, {
    data: { username: ess.username, password: ess.password, userRoleId: data().essRoleId, empNumber: data().essEmpNumber, status: true },
  });
  expect(res.status()).toBe(200);
  const user = (await res.json()).data;
  expect(user.id).toBeGreaterThan(0);
  save({ essUserId: user.id, essPassword: ess.password });
});

test('TC-USR-02 Username 4 characters', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ username: 'abcd' }) }), 'username');
});

test('TC-USR-03 Username 5 characters (boundary)', async ({ request }) => {
  const res = await request.post(API, { data: valid({ username: 'abcde' }) });
  expect(res.status()).toBe(200);
});

test('TC-USR-04 Username 40 characters (boundary)', async ({ request }) => {
  const res = await request.post(API, { data: valid({ username: chars(40, 'u') }) });
  expect(res.status()).toBe(200);
});

test('TC-USR-05 Username 41 characters', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ username: chars(41, 'u') }) }), 'username');
});

test('TC-USR-06 Duplicate username', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ username: 'Admin' }) }), 'username');
});

test('TC-USR-07 Reuse username of a deleted user', async ({ request }) => {
  const deleted = await ensureDeletedUser(request);
  const res = await request.post(API, { data: valid({ username: deleted.username }) });
  expect(res.status()).toBe(200);
});

test('TC-USR-08 Weak password', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ password: '123' }) }), 'password');
});

test('TC-USR-09 Role id cannot be assigned', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ userRoleId: 999 }) }), 'userRoleId');
});

test('TC-USR-10 Employee does not exist', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ empNumber: 99999 }) }), 'empNumber');
});

test('TC-USR-11 status sent as a string', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ status: 'true' }) }), 'status');
});

test('TC-USR-12 ESS calls create', async () => {
  const essCtx = await essSession();
  const res = await essCtx.post(API, { data: valid() });
  await expectError(res, 403, 'Unauthorized');
});
