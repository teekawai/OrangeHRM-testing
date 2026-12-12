import { test, expect } from '@playwright/test';
import { expectInvalid, expectError } from '../helpers/api';
import { essSession } from '../helpers/fixtures';
import { data, leavePeriod, save } from '../../test-data/data';

// API "Add leave entitlement" - POST /api/v2/leave/leave-entitlements
const API = 'api/v2/leave/leave-entitlements';


const valid = (over: Record<string, unknown> = {}) => ({
  empNumber: data().essEmpNumber,
  leaveTypeId: data().leaveTypeId,
  fromDate: leavePeriod.fromDate,
  toDate: leavePeriod.toDate,
  entitlement: 10,
  ...over,
});


test('TC-ENT-01 Valid entitlement', async ({ request }) => {
  const res = await request.post(API, { data: valid() });
  expect(res.status()).toBe(200);
  const ent = (await res.json()).data;
  expect(ent.id).toBeGreaterThan(0);
  expect(Number(ent.entitlement)).toBe(10);
  save({ ent01Id: ent.id });
});

test('TC-ENT-02 Add again for the same employee, type and period', async ({ request }) => {
  const res = await request.post(API, { data: valid({ entitlement: 5 }) });
  expect(res.status()).toBe(200);
  const ent = (await res.json()).data;
  expect(ent.id).toBe(data().ent01Id);
  expect(Number(ent.entitlement)).toBe(15);
});

test('TC-ENT-03 Entitlement 0 (boundary)', async ({ request }) => {
  const res = await request.post(API, { data: valid({ entitlement: 0 }) });
  expect(res.status()).toBe(200);
});

test('TC-ENT-04 Negative entitlement', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ entitlement: -1 }) }), 'entitlement');
});

test('TC-ENT-05 Decimal entitlement', async ({ request }) => {
  const res = await request.post(API, { data: valid({ entitlement: 1.5 }) });
  expect(res.status()).toBe(200);
});

test('TC-ENT-06 Very large value', async ({ request }) => {
  const res = await request.post(API, { data: valid({ entitlement: 100000 }) });
  expect(res.status()).toBe(422);
});

test('TC-ENT-07 fromDate equals toDate', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ fromDate: '2026-12-31', toDate: '2026-12-31' }) }), 'fromDate');
});

test('TC-ENT-08 fromDate after toDate', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ fromDate: '2026-12-31', toDate: '2026-01-01' }) }), 'fromDate');
});

test('TC-ENT-09 Wrong date format', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ fromDate: '01/01/2026' }) }), 'fromDate');
});

test('TC-ENT-10 Leave type does not exist', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ leaveTypeId: 9999 }) }), 'leaveTypeId');
});

test('TC-ENT-11 Employee does not exist', async ({ request }) => {
  await expectInvalid(await request.post(API, { data: valid({ empNumber: 99999 }) }), 'empNumber');
});

test('TC-ENT-12 Bulk assign by sub unit', async ({ request }) => {
  // Precondition: the ESS employee belongs to the sub unit
  const job = await request.put(`api/v2/pim/employees/${data().essEmpNumber}/job-details`, {
    data: { joinedDate: null, jobTitleId: null, empStatusId: null, jobCategoryId: null, subunitId: data().subunitId, locationId: null },
  });
  expect(job.status()).toBe(200);
  const { empNumber, ...rest } = valid({ entitlement: 1 });
  const res = await request.post(API, { data: { ...rest, bulkAssign: true, subunitId: data().subunitId } });
  expect(res.status()).toBe(200);
  const b = await res.json();
  expect(b.meta.count).toBe(1);
});

test('TC-ENT-13 ESS calls create', async () => {
  const essCtx = await essSession();
  await expectError(await essCtx.post(API, { data: valid() }), 403, 'Unauthorized');
});
