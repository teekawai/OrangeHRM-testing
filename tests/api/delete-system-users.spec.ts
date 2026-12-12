import { test, expect } from '@playwright/test';
import { expectInvalid, expectError } from '../helpers/api';
import { createEmployee, createUser } from '../helpers/fixtures';
import { data, save } from '../../test-data/data';

// API "Delete system users" - DELETE /api/v2/admin/users (body: ids)
const API = 'api/v2/admin/users';


test.beforeAll(async ({ request }) => {
  // Two users created only for the delete test cases
  const e1 = await createEmployee(request, 'Delete', 'Target');
  const e2 = await createEmployee(request, 'Delete', 'Second');
  const id1 = await createUser(request, e1, 'deltarget01', 'Del#Ohrm2026');
  const id2 = await createUser(request, e2, 'deltarget02', 'Del#Ohrm2026');
  save({ deleteUserId: id1, deleteUserId2: id2 });
});

test('TC-USR-21 Delete one user', async ({ request }) => {
  const id = data().deleteUserId!;
  const res = await request.delete(API, { data: { ids: [id] } });
  expect(res.status()).toBe(200);
  expect((await res.json()).data).toEqual([id]);
  const list = await (await request.get(API, { params: { limit: 0 } })).json();
  expect(list.data.some((u: any) => u.id === id)).toBe(false);
});

test('TC-USR-25 Delete the logged-in user', async ({ request }) => {
  await expectInvalid(await request.delete(API, { data: { ids: [data().adminUserId!] } }), 'ids');
});

test('TC-USR-26 Only ids that do not exist', async ({ request }) => {
  await expectError(await request.delete(API, { data: { ids: [99999] } }), 404);
});

test('TC-USR-27 Existing and non-existing ids', async ({ request }) => {
  const id2 = data().deleteUserId2!;
  const res = await request.delete(API, { data: { ids: [id2, 99999] } });
  expect(res.status()).toBe(200);
  expect((await res.json()).data).toEqual([id2]);
});

test('TC-USR-28 Id is 0', async ({ request }) => {
  await expectInvalid(await request.delete(API, { data: { ids: [0] } }), 'ids');
});
