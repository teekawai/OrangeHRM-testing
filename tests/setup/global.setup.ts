import { test as setup, expect } from '@playwright/test';
import fs from 'fs';
import { login } from '../helpers/api';
import { admin, leaveTypeName, noBalanceLeaveTypeName, subunitName, reset, save } from '../../test-data/data';

setup('Log in as Admin and prepare the test data', async () => {
  reset();
  fs.mkdirSync('state', { recursive: true });

  // 1. Log in as Admin and keep the session cookie for the following tests
  const { ctx, location } = await login(admin.username, admin.password);
  expect(location).not.toContain('/auth/login');
  await ctx.storageState({ path: 'state/admin.json' });

  // 2. Ids of the Admin user, the Admin employee and the user roles
  const users = await (await ctx.get('api/v2/admin/users?username=Admin')).json();
  const adminUser = users.data[0];
  save({ adminUserId: adminUser.id, adminEmpNumber: adminUser.employee.empNumber, adminRoleId: adminUser.userRole.id, essRoleId: 2 });

  // 3. Leave period: 1 January (current period 2026-01-01 .. 2026-12-31)
  const lp = await (await ctx.get('api/v2/leave/leave-period')).json();
  if (!lp.meta.leavePeriodDefined) {
    expect((await ctx.put('api/v2/leave/leave-period', { data: { startMonth: 1, startDay: 1 } })).status()).toBe(200);
  }

  // 4. Leave types: one with entitlements, one without
  const types = (await (await ctx.get('api/v2/leave/leave-types?limit=50')).json()).data as any[];
  const ensureType = async (name: string) => {
    const found = types.find((t) => t.name === name);
    if (found) return found.id;
    const r = await ctx.post('api/v2/leave/leave-types', { data: { name, situational: false } });
    expect(r.status()).toBe(200);
    return (await r.json()).data.id;
  };
  const leaveTypeId = await ensureType(leaveTypeName);
  const noBalanceLeaveTypeId = await ensureType(noBalanceLeaveTypeName);

  // 5. Sub unit used for bulk assignment
  const units = (await (await ctx.get('api/v2/admin/subunits')).json()).data as any[];
  let subunit = units.find((u) => u.name === subunitName);
  if (!subunit) {
    const r = await ctx.post('api/v2/admin/subunits', { data: { name: subunitName, unitId: 'QA', description: 'Test team', parentId: units[0].id } });
    expect(r.status()).toBe(200);
    subunit = (await r.json()).data;
  }

  save({ leaveTypeId, noBalanceLeaveTypeId, subunitId: subunit.id });
});
