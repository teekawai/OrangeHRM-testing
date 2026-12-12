import { test, expect } from '@playwright/test';
import { expectInvalid, expectError } from '../helpers/api';
import { picture, tempEssSession } from '../helpers/fixtures';
import { chars, save } from '../../test-data/data';

// API "Add employee" - POST /api/v2/pim/employees
const API = 'api/v2/pim/employees';


test('TC-EMP-01 Valid employee', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: 'Minh', lastName: 'Nguyen', employeeId: 'E2026001' } });
  expect(res.status()).toBe(200);
  const emp = (await res.json()).data;
  expect(emp.empNumber).toBeGreaterThan(0);
  save({ essEmpNumber: emp.empNumber, employeeIdE2026001EmpNumber: emp.empNumber });
});

test('TC-EMP-02 Missing firstName', async ({ request }) => {
  const res = await request.post(API, { data: { lastName: 'Nguyen' } });
  await expectInvalid(res, 'firstName');
});

test('TC-EMP-03 Missing lastName', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: 'Minh' } });
  await expectInvalid(res, 'lastName');
});

test('TC-EMP-04 firstName 30 characters (boundary)', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: chars(30, 'F'), lastName: 'Boundary' } });
  expect(res.status()).toBe(200);
});

test('TC-EMP-05 firstName 31 characters', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: chars(31, 'F'), lastName: 'Boundary' } });
  await expectInvalid(res, 'firstName');
});

test('TC-EMP-06 employeeId 10 characters (boundary)', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: 'Id', lastName: 'Ten', employeeId: 'E202600010' } });
  expect(res.status()).toBe(200);
});

test('TC-EMP-07 employeeId 11 characters', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: 'Id', lastName: 'Eleven', employeeId: 'E2026000011' } });
  await expectInvalid(res, 'employeeId');
});

test('TC-EMP-08 Duplicate employeeId', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: 'Dup', lastName: 'Id', employeeId: 'E2026001' } });
  await expectInvalid(res, 'employeeId');
});

test('TC-EMP-09 No employeeId', async ({ request }) => {
  const res = await request.post(API, { data: { firstName: 'Ngoc', lastName: 'Tran' } });
  expect(res.status()).toBe(200);
});

test('TC-EMP-10 Valid PNG picture under 1 MB', async ({ request }) => {
  const res = await request.post(API, {
    data: { firstName: 'Photo', lastName: 'Valid', empPicture: picture('photo-200kb.png', 'image/png') },
  });
  expect(res.status()).toBe(200);
});

test('TC-EMP-11 Picture of a type that is not allowed', async ({ request }) => {
  const res = await request.post(API, {
    data: { firstName: 'Photo', lastName: 'Pdf', empPicture: picture('document.pdf', 'application/pdf') },
  });
  await expectInvalid(res, 'empPicture');
});

test('TC-EMP-12 Picture larger than 1 MB', async ({ request }) => {
  const res = await request.post(API, {
    data: { firstName: 'Photo', lastName: 'Large', empPicture: picture('photo-1_1mb.png', 'image/png') },
  });
  await expectInvalid(res, 'empPicture');
});

test('TC-EMP-13 ESS calls create', async ({ request }) => {
  const essCtx = await tempEssSession(request);
  const res = await essCtx.post(API, { data: { firstName: 'Ess', lastName: 'Create' } });
  await expectError(res, 403, 'Unauthorized');
});
