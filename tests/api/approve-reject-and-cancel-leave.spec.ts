import { test, expect, APIRequestContext, APIResponse } from '@playwright/test';
import { anonymous, body, expectInvalid, expectError } from '../helpers/api';
import { essSession, leaveRequestStatus } from '../helpers/fixtures';
import { data, leavePeriod, save } from '../../test-data/data';

// API "Approve, reject and cancel leave" - PUT /api/v2/leave/employees/leave-requests/{leaveRequestId}
const url = (id: number) => `api/v2/leave/employees/leave-requests/${id}`;


let ess: APIRequestContext;

test.beforeAll(async () => {
  ess = await essSession();
});


async function expectRule(res: APIResponse, message: string) {
  expect(res.status()).toBe(400);
  expect((await body(res)).error.message).toBe(message);
}

test('TC-APR-01 Admin approves a pending request of ESS', async ({ request }) => {
  const id = data().lvr01RequestId!;
  const res = await request.put(url(id), { data: { action: 'APPROVE' } });
  expect(res.status()).toBe(200);
  expect(await leaveRequestStatus(request, id)).toBe('Scheduled');
});

test('TC-APR-02 Admin rejects a pending request', async ({ request }) => {
  const id = data().lvr02RequestId!;
  const res = await request.put(url(id), { data: { action: 'REJECT' } });
  expect(res.status()).toBe(200);
  expect(await leaveRequestStatus(request, id)).toBe('Rejected');
});

test('TC-APR-03 Admin cancels a scheduled request', async ({ request }) => {
  const id = data().lvr01RequestId!;
  const res = await request.put(url(id), { data: { action: 'CANCEL' } });
  expect(res.status()).toBe(200);
  expect(await leaveRequestStatus(request, id)).toBe('Cancelled');
});

test('TC-APR-04 Approve a rejected or cancelled request', async ({ request }) => {
  await expectRule(await request.put(url(data().lvr02RequestId!), { data: { action: 'APPROVE' } }), 'Performed action not allowed');
});

test('TC-APR-05 Unknown action', async ({ request }) => {
  await expectRule(await request.put(url(data().lvr03RequestId!), { data: { action: 'DELETE' } }), 'Performed action not allowed');
});

test('TC-APR-06 Admin approves own leave request', async ({ request }) => {
  // Precondition: the Admin employee has an entitlement and applies for one day
  const ent = await request.post('api/v2/leave/leave-entitlements', {
    data: { empNumber: data().adminEmpNumber, leaveTypeId: data().leaveTypeId, ...leavePeriod, entitlement: 5 },
  });
  expect(ent.status()).toBe(200);
  const apply = await request.post('api/v2/leave/leave-requests', {
    data: { leaveTypeId: data().leaveTypeId, fromDate: '2026-12-16', toDate: '2026-12-16', duration: { type: 'full_day' }, comment: null },
  });
  expect(apply.status()).toBe(200);
  const adminRequestId = (await apply.json()).data.id;
  save({ adminRequestId });
  await expectRule(await request.put(url(adminRequestId), { data: { action: 'APPROVE' } }), 'Performed action not allowed');
});

test('TC-APR-07 ESS approves own request', async () => {
  await expectRule(await ess.put(url(data().lvr03RequestId!), { data: { action: 'APPROVE' } }), 'Performed action not allowed');
});

test('TC-APR-08 ESS cancels own pending request', async () => {
  const id = data().lvr03RequestId!;
  const res = await ess.put(url(id), { data: { action: 'CANCEL' } });
  expect(res.status()).toBe(200);
  expect(await leaveRequestStatus(ess, id, true)).toBe('Cancelled');
});

test('TC-APR-09 ESS acts on the request of another employee', async () => {
  await expectError(await ess.put(url(data().adminRequestId!), { data: { action: 'CANCEL' } }), 403, 'Unauthorized');
});

test('TC-APR-10 Request has days in different statuses', async ({ request }) => {
  const id = data().lvr15RequestId!;
  const leaves = (await (await request.get(`api/v2/leave/leave-requests/${id}/leaves`)).json()).data;
  const one = await request.put(`api/v2/leave/leaves/${leaves[0].id}`, { data: { action: 'CANCEL' } });
  expect(one.status()).toBe(200);
  await expectRule(await request.put(url(id), { data: { action: 'APPROVE' } }), 'Leave request has multiple statuses');
});

test('TC-APR-11 Request id does not exist', async ({ request }) => {
  await expectError(await request.put(url(99999), { data: { action: 'APPROVE' } }), 404);
});

test('TC-APR-12 Missing action', async ({ request }) => {
  await expectInvalid(await request.put(url(data().lvr15RequestId!), { data: {} }), 'action');
});

test('TC-APR-13 Not logged in', async () => {
  const ctx = await anonymous();
  await expectError(await ctx.put(url(data().lvr15RequestId!), { data: { action: 'APPROVE' } }), 401, 'Session expired');
});
