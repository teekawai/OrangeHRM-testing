import { defineConfig } from '@playwright/test';

// The spec files depend on data created by earlier files, so they run one
// after another (1 worker) in the order of Section 4.3. Projects are run in
// the order in which they are declared below.
const order = [
  'add-employee',
  'add-system-user',
  'log-in',
  'check-password-strength',
  'get-list-of-system-users',
  'view-and-edit-system-user',
  'delete-system-users',
  'change-password',
  'add-leave-entitlement',
  'apply-leave',
  'approve-reject-and-cancel-leave',
  'search-employees',
];

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['html', { open: 'never' }], ['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    // Trailing slash: request paths are written without a leading slash
    // (e.g. 'api/v2/admin/users') so that /web/index.php is kept.
    baseURL: 'http://localhost:8080/web/index.php/',
    extraHTTPHeaders: { Accept: 'application/json' },
  },
  projects: [
    { name: 'setup', testMatch: /global\.setup\.ts/ },
    ...order.map((name) => ({
      name,
      testMatch: new RegExp(`api/${name}\\.spec\\.ts`),
      dependencies: ['setup'],
      use: { storageState: 'state/admin.json' },
    })),
  ],
});
