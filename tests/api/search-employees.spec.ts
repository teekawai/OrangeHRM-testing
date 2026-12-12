import { test, expect } from '@playwright/test';
import { expectInvalid } from '../helpers/api';
import { essSession } from '../helpers/fixtures';
import { chars } from '../../test-data/data';

// API "Search employees" - GET /api/v2/pim/employees
const API = 'api/v2/pim/employees';

test('TC-EMP-14 Search by part of a name', async ({ request }) => {
  const res = await request.get(API, { params: { nameOrId: 'Min', limit: 0 } });
  expect(res.status()).toBe(200);
  const list = (await res.json()).data as any[];
  expect(list.length).toBeGreaterThan(0);
  for (const e of list) {
    const text = `${e.firstName} ${e.middleName} ${e.lastName} ${e.employeeId}`.toLowerCase();
    expect(text).toContain('min');
  }
});

test('TC-EMP-15 Search by exact employeeId', async ({ request }) => {
  const res = await request.get(API, { params: { employeeId: 'E2026001' } });
  expect(res.status()).toBe(200);
  const list = (await res.json()).data as any[];
  expect(list.map((e) => e.employeeId)).toEqual(['E2026001']);
});

test('TC-EMP-16 Include past employees', async ({ request }) => {
  const current = (await (await request.get(API, { params: { includeEmployees: 'onlyCurrent', limit: 0 } })).json()).data as any[];
  const res = await request.get(API, { params: { includeEmployees: 'currentAndPast', limit: 0 } });
  expect(res.status()).toBe(200);
  const all = (await res.json()).data as any[];
  expect(all.some((e) => e.terminationId !== null)).toBe(true);
  expect(all.length).toBeGreaterThan(current.length);
});

test('TC-EMP-17 Invalid includeEmployees', async ({ request }) => {
  await expectInvalid(await request.get(API, { params: { includeEmployees: '5' } }), 'includeEmployees');
});

test('TC-EMP-18 nameOrId 101 characters', async ({ request }) => {
  await expectInvalid(await request.get(API, { params: { nameOrId: chars(101, 'n') } }), 'nameOrId');
});

test('TC-EMP-19 Invalid sort field', async ({ request }) => {
  await expectInvalid(await request.get(API, { params: { sortField: 'employee.salary' } }), 'sortField');
});

test('TC-EMP-20 ESS lists employees', async () => {
  const ess = await essSession();
  const res = await ess.get(API);
  expect(res.status()).toBe(200);
  // ESS has no employee access through this API, so the list is empty
  expect((await res.json()).data).toEqual([]);
});
