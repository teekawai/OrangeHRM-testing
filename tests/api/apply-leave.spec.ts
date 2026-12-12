import { test, expect, APIRequestContext, APIResponse } from '@playwright/test';
import { body, expectInvalid } from '../helpers/api';
import { essSession, leaveRequestStatus } from '../helpers/fixtures';
import { chars, data, save } from '../../test-data/data';

// API "Apply leave" - POST /api/v2/leave/leave-requests (logged in as ESS)
const API = 'api/v2/leave/leave-requests';


let ess: APIRequestContext;
test.beforeAll(async () => {
  ess = await essSession();
});

const req = (over: Record<string, unknown>) => ({ leaveTypeId: data().leaveTypeId, comment: null, ...over });

async function expectRule(res: APIResponse, message: string | RegExp) {
  expect(res.status()).toBe(400);
  const b = await body(res);
  expect(b.error.message).toMatch(message);
}

test('TC-LVR-01 Single working day, full day', async () => {
  const res = await ess.post(API, { data: req({ fromDate: '2026-12-14', toDate: '2026-12-14', duration: { type: 'full_day' } }) });
  expect(res.status()).toBe(200);
  const lr = (await res.json()).data;
  save({ lvr01RequestId: lr.id });
  expect(await leaveRequestStatus(ess, lr.id, true)).toBe('Pending Approval');
});

test('TC-LVR-02 Single day, half day morning', async () => {
  const res = await ess.post(API, { data: req({ fromDate: '2026-12-15', toDate: '2026-12-15', duration: { type: 'half_day_morning' } }) });
  expect(res.status()).toBe(200);
  save({ lvr02RequestId: (await res.json()).data.id });
});

test('TC-LVR-03 Multi-day, partial "all" half day', async () => {
  const res = await ess.post(API, {
    data: req({ fromDate: '2026-12-21', toDate: '2026-12-23', partialOption: 'all', duration: { type: 'half_day_afternoon' } }),
  });
  expect(res.status()).toBe(200);
  save({ lvr03RequestId: (await res.json()).data.id });
});

test('TC-LVR-04 No entitlement for the leave type', async () => {
  const res = await ess.post(API, {
    data: req({ leaveTypeId: data().noBalanceLeaveTypeId, fromDate: '2026-12-16', toDate: '2026-12-16', duration: { type: 'full_day' } }),
  });
  await expectRule(res, 'Leave Balance Exceeded');
});

test('TC-LVR-05 Overlaps an existing request', async () => {
  const res = await ess.post(API, { data: req({ fromDate: '2026-12-14', toDate: '2026-12-14', duration: { type: 'full_day' } }) });
  await expectRule(res, 'Overlapping Leave Request Found');
});

test('TC-LVR-06 Only weekend days', async () => {
  const res = await ess.post(API, { data: req({ fromDate: '2026-12-19', toDate: '2026-12-20' }) });
  await expectRule(res, 'Failed to Submit: No Working Days Selected');
});

test('TC-LVR-07 Beyond the leave period', async () => {
  const res = await ess.post(API, { data: req({ fromDate: '2026-12-28', toDate: '2028-01-05' }) });
  await expectRule(res, /^Cannot Apply Leave Beyond/);
});

test('TC-LVR-08 fromDate after toDate', async () => {
  const res = await ess.post(API, { data: req({ fromDate: '2026-12-16', toDate: '2026-12-14' }) });
  await expectInvalid(res, 'fromDate');
  expect((await body(res)).error.data.invalidParamKeys).toContain('duration');
});

test('TC-LVR-09 partialOption on a single day', async () => {
  await expectInvalid(
    await ess.post(API, { data: req({ fromDate: '2026-12-17', toDate: '2026-12-17', partialOption: 'all', duration: { type: 'half_day_morning' } }) }),
    'partialOption',
  );
});

test('TC-LVR-10 Unknown partialOption', async () => {
  await expectInvalid(
    await ess.post(API, { data: req({ fromDate: '2026-12-21', toDate: '2026-12-23', partialOption: 'half', duration: { type: 'half_day_morning' } }) }),
    'partialOption',
  );
});

test('TC-LVR-11 Multi-day partial without duration', async () => {
  await expectInvalid(
    await ess.post(API, { data: req({ fromDate: '2026-12-21', toDate: '2026-12-23', partialOption: 'start' }) }),
    'duration',
  );
});

test('TC-LVR-12 full_day with a partial option', async () => {
  await expectInvalid(
    await ess.post(API, { data: req({ fromDate: '2026-12-21', toDate: '2026-12-23', partialOption: 'all', duration: { type: 'full_day' } }) }),
    'duration',
  );
});

test('TC-LVR-13 specify_time with fromTime after toTime', async () => {
  await expectInvalid(
    await ess.post(API, {
      data: req({ fromDate: '2026-12-17', toDate: '2026-12-17', duration: { type: 'specify_time', fromTime: '13:00', toTime: '09:00' } }),
    }),
    'duration',
  );
});

test('TC-LVR-14 endDuration without start_end', async () => {
  await expectInvalid(
    await ess.post(API, {
      data: req({
        fromDate: '2026-12-21',
        toDate: '2026-12-23',
        partialOption: 'start',
        duration: { type: 'half_day_morning' },
        endDuration: { type: 'half_day_morning' },
      }),
    }),
    'endDuration',
  );
});

test('TC-LVR-15 Comment 255 characters (boundary)', async () => {
  const comment = chars(255, 'c');
  const res = await ess.post(API, { data: req({ fromDate: '2026-12-28', toDate: '2026-12-29', comment }) });
  expect(res.status()).toBe(200);
  const id = (await res.json()).data.id;
  save({ lvr15RequestId: id });
  const comments = await (await ess.get(`api/v2/leave/leave-requests/${id}/leave-comments`)).json();
  expect(comments.data[0].comment).toBe(comment);
});

test('TC-LVR-16 Comment 256 characters', async () => {
  await expectInvalid(
    await ess.post(API, { data: req({ fromDate: '2026-12-30', toDate: '2026-12-30', comment: chars(256, 'c') }) }),
    'comment',
  );
});

test('TC-LVR-17 Leave type does not exist', async () => {
  await expectInvalid(
    await ess.post(API, { data: req({ leaveTypeId: 9999, fromDate: '2026-12-30', toDate: '2026-12-30' }) }),
    'leaveTypeId',
  );
});
