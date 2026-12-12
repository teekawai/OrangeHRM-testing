import { test, expect } from '@playwright/test';
import { login, getCsrfToken, anonymous } from '../helpers/api';
import { createEmployee, createUser, ensureDeletedUser, ensureDisabledUser } from '../helpers/fixtures';
import { admin, data } from '../../test-data/data';

// API "Log in" - POST /auth/validate (form: _token, username, password)


test('TC-AUTH-01 Valid Admin login', async () => {
  const r = await login(admin.username, admin.password);
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/pim/viewEmployeeList');
});

test('TC-AUTH-02 Valid ESS login', async () => {
  const r = await login('essuser01', data().essPassword!);
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/pim/viewMyDetails');
});

test('TC-AUTH-03 Wrong password', async () => {
  const r = await login(admin.username, 'Admin@Wrong2026');
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('Invalid credentials');
});

test('TC-AUTH-04 Username does not exist', async () => {
  const r = await login('nouser2026', admin.password);
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('Invalid credentials');
});

test('TC-AUTH-05 Empty username and password', async () => {
  const r = await login('', '');
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('Invalid credentials');
});

test('TC-AUTH-06 Missing or wrong CSRF token', async () => {
  const r = await login(admin.username, admin.password, 'abc123');
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('CSRF token validation failed');
});

test('TC-AUTH-07 User is disabled', async ({ request }) => {
  const u = await ensureDisabledUser(request);
  const r = await login(u.username, u.password);
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('Account disabled');
});

test('TC-AUTH-08 Employee of the user is terminated', async ({ request }) => {
  const emp = await createEmployee(request, 'Terminated', 'Employee');
  await createUser(request, emp, 'termuser01', 'Term#Ohrm2026');
  const t = await request.post(`api/v2/pim/employees/${emp}/terminations`, {
    data: { date: '2026-11-30', terminationReasonId: 1, note: 'Test' },
  });
  expect(t.status()).toBe(200);
  const r = await login('termuser01', 'Term#Ohrm2026');
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('Employee is terminated');
});

test('TC-AUTH-09 User has been deleted', async ({ request }) => {
  const u = await ensureDeletedUser(request);
  const r = await login(u.username, 'Del#Ohrm2026');
  expect(r.res.status()).toBe(302);
  expect(r.location).toContain('/auth/login');
  expect(r.error).toBe('Invalid credentials');
});

test('TC-AUTH-10 Correct password that breaks the current policy', async () => {
  // weakuser01 / weakpass is prepared by scripts/seed-weak-password-user.sh
  const r = await login('weakuser01', 'weakpass');
  expect(r.res.status()).toBe(302);
  expect(r.location).toMatch(/\/auth\/changeWeakPassword\/resetCode\/.+/);
});

test('TC-AUTH-11 Call a REST API after login', async () => {
  const { ctx } = await login(admin.username, admin.password);
  const res = await ctx.get('api/v2/admin/users');
  expect(res.status()).toBe(200);
  expect((await res.json()).data.length).toBeGreaterThan(0);
});

test('TC-AUTH-12 Call a REST API after logout', async () => {
  const { ctx } = await login(admin.username, admin.password);
  await ctx.get('auth/logout', { maxRedirects: 0 });
  const res = await ctx.get('api/v2/admin/users');
  expect(res.status()).toBe(401);
  expect((await res.json()).error.message).toBe('Session expired');
});
