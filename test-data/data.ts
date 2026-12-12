import fs from 'fs';
import path from 'path';

// Fixed test data (Table 4.31)
export const admin = { username: 'Admin', password: 'Admin@Ohrm2026', newPassword: 'Admin@Ohrm2027' };
export const ess = { username: 'essuser01', password: 'Ess#Ohrm2026', newPassword: 'Ess#Ohrm2027' };

export const leavePeriod = { fromDate: '2026-01-01', toDate: '2026-12-31' };
export const leaveTypeName = 'Annual Leave';
export const noBalanceLeaveTypeName = 'Unpaid Leave';
export const subunitName = 'QA Team';

// Ids created during the run are kept in test-data/runtime.json so that
// one spec file can use the data created by an earlier spec file.
const file = path.join(__dirname, 'runtime.json');

export type Runtime = {
  essRoleId?: number;
  adminRoleId?: number;
  adminEmpNumber?: number;
  adminUserId?: number;
  essEmpNumber?: number;
  essUserId?: number;
  essPassword?: string;
  employeeIdE2026001EmpNumber?: number;
  deleteUserId?: number;
  deleteUserId2?: number;
  deletedUsername?: string;
  disabledUsername?: string;
  disabledPassword?: string;
  leaveTypeId?: number;
  noBalanceLeaveTypeId?: number;
  subunitId?: number;
  lvr01RequestId?: number;
  lvr02RequestId?: number;
  lvr03RequestId?: number;
  lvr15RequestId?: number;
  apr01RequestId?: number;
  ent01Id?: number;
  adminRequestId?: number;
};

export function data(): Runtime {
  if (!fs.existsSync(file)) return {};
  return JSON.parse(fs.readFileSync(file, 'utf-8'));
}

export function save(values: Partial<Runtime>) {
  const next = { ...data(), ...values };
  fs.writeFileSync(file, JSON.stringify(next, null, 2));
}

export function reset() {
  fs.writeFileSync(file, '{}');
}

// Helpers to build strings of an exact length
export const chars = (n: number, ch = 'a') => ch.repeat(n);
// Password of length n with upper, lower, digit and special characters
export const strongPassword = (n: number) => ('Aa1@' + 'Xy7#kQ9!mZ2$'.repeat(10)).slice(0, n);
