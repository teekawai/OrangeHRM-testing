import fs from 'fs';
import path from 'path';
import { APIRequestContext, expect } from '@playwright/test';
import { loggedIn } from './api';
import { data, save } from '../../test-data/data';

const files = path.join(__dirname, '../../test-data/files');

/** empPicture object in the format used by the Add Employee form. */
export function picture(file: string, type: string) {
  const buf = fs.readFileSync(path.join(files, file));
  return { name: file, type, size: String(buf.length), base64: buf.toString('base64') };
}

/** Creates an employee (and optionally a user) and returns their ids. */
export async function createEmployee(admin: APIRequestContext, firstName: string, lastName: string) {
  const r = await admin.post('api/v2/pim/employees', { data: { firstName, lastName, middleName: '', employeeId: '' } });
  expect(r.status()).toBe(200);
  return (await r.json()).data.empNumber as number;
}

export async function createUser(
  admin: APIRequestContext,
  empNumber: number,
  username: string,
  password: string,
  status = true,
) {
  const r = await admin.post('api/v2/admin/users', {
    data: { username, password, status, userRoleId: data().essRoleId ?? 2, empNumber },
  });
  expect(r.status()).toBe(200);
  return (await r.json()).data.id as number;
}

/**
 * Session of a temporary ESS user, used by the tests that need an ESS session
 * before the ESS account of TC-USR-01 exists (e.g. TC-EMP-13).
 */
export async function tempEssSession(admin: APIRequestContext): Promise<APIRequestContext> {
  const username = 'esstemp01';
  const password = 'Temp#Ohrm2026';
  const exists = (await (await admin.get(`api/v2/admin/users?username=${username}`)).json()).meta.total > 0;
  if (!exists) {
    const emp = await createEmployee(admin, 'Temp', 'Employee');
    await createUser(admin, emp, username, password);
  }
  return loggedIn(username, password);
}

/** Session of the ESS user created in TC-USR-01. */
export async function essSession(): Promise<APIRequestContext> {
  const d = data();
  return loggedIn('essuser01', d.essPassword ?? 'Ess#Ohrm2026');
}

/** A user that has been deleted (the user deleted in TC-USR-21, created here if it does not exist yet). */
export async function ensureDeletedUser(admin: APIRequestContext) {
  const d = data();
  if (d.deletedUsername) return { username: d.deletedUsername, id: d.deleteUserId! };
  const username = 'deluser01';
  const emp = await createEmployee(admin, 'Delete', 'One');
  const id = await createUser(admin, emp, username, 'Del#Ohrm2026');
  const r = await admin.delete('api/v2/admin/users', { data: { ids: [id] } });
  expect(r.status()).toBe(200);
  save({ deletedUsername: username, deleteUserId: id });
  return { username, id };
}

/** A user whose status is Disabled (same situation as TC-USR-17). */
export async function ensureDisabledUser(admin: APIRequestContext) {
  const d = data();
  if (d.disabledUsername) return { username: d.disabledUsername, password: d.disabledPassword! };
  const username = 'disuser01';
  const password = 'Dis#Ohrm2026';
  const emp = await createEmployee(admin, 'Disabled', 'User');
  await createUser(admin, emp, username, password, false);
  save({ disabledUsername: username, disabledPassword: password });
  return { username, password };
}

/**
 * Status of a leave request, read from the leave list (the same list as the
 * Leave List / My Leave pages). mine = true uses the list of the logged-in user.
 */
export async function leaveRequestStatus(ctx: APIRequestContext, id: number, mine = false): Promise<string> {
  const path = mine ? 'api/v2/leave/leave-requests' : 'api/v2/leave/employees/leave-requests';
  const qs = 'fromDate=2026-01-01&toDate=2026-12-31&limit=0&statuses[]=-1&statuses[]=0&statuses[]=1&statuses[]=2&statuses[]=3';
  const list = (await (await ctx.get(`${path}?${qs}`)).json()).data as any[];
  const lr = list.find((r) => r.id === id);
  return lr ? lr.leaveBreakdown.map((b: any) => b.name).join(', ') : 'not found';
}
