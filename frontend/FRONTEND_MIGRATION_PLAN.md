# AssetFlow frontend migration plan

## Start with routing

The frontend migration is complete through checkpoint 18. Use Assignments as the reference for feature structure. The final review records the automated checks and the remaining live verification.

Assignments is already organized under `src/features/assignments/`. The previous [frontend refactor log](./FRONTEND_REFACTOR_PLAN.md) records earlier work. Use this plan for the next migration.

## Target structure

```text
frontend/src/
├── main.tsx
├── app.tsx
├── app/
│   ├── router.tsx
│   └── providers/
├── layouts/
├── features/
│   └── assignments/
│       ├── index.ts
│       ├── pages/
│       ├── components/
│       ├── hooks/
│       ├── services/
│       └── lib/
├── components/
├── lib/
└── store/
```

| Location | Responsibility |
| --- | --- |
| `app/router.tsx` | Declare URLs, route nesting, guards, and redirects in explicit React Router JSX. A feature can expose a lazy page through its entry point. |
| `main.tsx`, `app.tsx`, and `app/providers/` | Mount the application, set up providers, and coordinate session loading, errors, and forced password changes. |
| `layouts/` | Render the signed-in shell, header, sidebar, navigation, and workspace-wide UI. |
| `features/<name>/index.ts` | Public entry point and the only file directly in a feature folder. Export the route pages and the specific components, hooks, or types that other features need. |
| `features/<name>/pages/` | Compose screens and own local page state, such as filters, sorting, pagination, and the selected record. |
| `features/<name>/components/` | Feature UI, including tables, forms, dialogs, panels, event handlers, and toasts. |
| `features/<name>/hooks/` | Named TanStack Query hooks. Keep query keys, request conditions, mutations, and invalidation here. |
| `features/<name>/services/` | Named HTTP operations that use the shared `src/lib/api.ts` client. |
| `features/<name>/lib/` | Feature types, Zod schemas, formatters, and small helpers. |
| `components/`, `lib/`, and `store/` | Shared UI, cross-feature utilities, and global client preferences. |

Create each folder when it has a job. Use direct relative imports within a feature and its public entry point across features. Group public exports by responsibility as in Auth, using only the groups that apply. Keep type exports together. Follow the Assignments naming style for migrated files, such as `TransfersPage.tsx`, `useTransfers.ts`, and `transfers.service.ts`. Keep related JSX together. One hook file per feature is a good starting point, with separate hook files only when they make a large workflow easier to find.

The request path should read **page or component → named hook → feature service → shared API client → backend**. The page or component renders loading, empty, error, and success states from the hook. Keep cross-feature actions with their owners. For example, Assignments opens the Returns feature's return dialog.

## Checkpoint 1 details

1. Record the current mappings in `src/app/router.tsx`, including the public routes, signed-in routes, admin tabs, and compatibility redirects.
2. Keep `router.tsx` as the searchable route list. Keep public, workspace, and administration routes visibly grouped. If a route concern needs a separate module, start with the administration tab definitions. The router and signed-in shell both consume those definitions, so give them a clear source they can import.
3. Keep existing page imports during this checkpoint. Switch each feature to its public entry point when that feature is migrated. Preserve lazy loading and the existing Suspense boundaries.
4. Verify direct URLs and role gates. Include `/login`, `/sign`, `/change-password`, `/`, `/assignments`, `/inventory/:id`, `/admin`, `/admin/users/:id`, and the redirects from `/approvals`, `/damage`, and `/my/profile`. Check admin landing tabs, query parameters, and back navigation. Confirm a direct restricted URL still enforces its route guard.

## Migration order

Each row is a checkpoint for a separate review. Complete the verification for one row before starting the next.

| Step | Area | Work and acceptance checks |
| --- | --- | --- |
| 0 | Assignments reference | Complete. Use its feature entry point, page composition, query hooks, HTTP service, and feature library as the example. |
| 1 | Routing | Implemented. Admin routes are explicit JSX in the router. The router and workspace shell share tab metadata from app/administration-tabs.ts. Production typecheck and build passed. In-memory checks covered 29 route matches, redirects, guard outcomes, and administration tabs. Live browser navigation and back-history checks remain unverified. |
| 2 | App entry and authentication | Implemented. Auth has a public entry point, named hooks, and HTTP services. The app entry uses the session hook. TypeScript and production build passed. Mocked checks covered session restoration and expiry, successful and failed sign-in and password changes, sign-out cache eviction, and forced-password routes. Live sign-in, browser redirects, and window-focus refetch were not exercised. |
| 3 | Workspace shell and navigation | Implemented under src/layouts/workspace. Added a public entry point, grouped the shell UI and navigation, and moved TanStack reads into hooks. Typecheck and production build passed. In-memory checks covered role-specific links, titles, layout flags, active links, cached badges, and asset inspection. Live responsive behavior, focus restoration, and Socket.IO delivery remain unverified. |
| 4 | Transfers | Implemented. The feature entry point exposes the lazy page and transfer type. Frontend queries and mutations use named hooks and services. TypeScript and build passed. Mocked checks covered API payloads, pagination, validation, receipt failure, cache invalidation, status filters, and pending-only actions. Live browser dialogs and cross-department updates remain unverified. |
| 5 | Returns & Inspections | Implemented. The feature entry point exposes the lazy page, shared assignment return dialog, and public status and data helpers. Named hooks and services own data access. TypeScript, build, and the Returns import scan passed. Mocked checks covered both initiation payloads, receipt failure, inspection validation, completion, cancellation, cache invalidation, and queue filters. Live dialog focus and backend routing into damage or repair remain unverified. |
| 6 | Maintenance & Damage and Loss | Implemented. Task and incident screens share the Maintenance feature entry point. TanStack queries and mutations live in hooks, and task and incident requests use named HTTP services. TypeScript, build, and import checks passed. Mocked checks covered role-dependent tabs and actions, incident review rules, API payloads, failure handling, and cache refresh. Live dialogs and backend task and incident transitions remain unverified. |
| 7 | Requests & Approvals | Implemented. All Requests, Approvals Queue, and My Requests share the Requests entry point. Named hooks and services own request data, and fulfillment reuses the Assignments mutation. Mocked checks covered all three scopes, role-dependent review actions, create/review/cancel/fulfill payloads, errors, and cache refresh. Live dialog interactions and backend request transitions remain unverified. |
| 8 | My Assets | Implemented. The table, details drawer, and incident ticket have separate components. Named hooks and services retain owner-scoped reads and conditional incident polling. Receipt confirmation uses the Assignments hook. Mocked checks covered owner visibility, history, available actions, receipt payloads and failures, and cache invalidation. Live drawer interactions and incident updates remain unverified. |
| 9 | Inventory | Implemented. The lazy list and detail pages share the Inventory entry point. Hooks and services preserve server pagination, export filters, detail and history keys, and registration. Inventory reuses Assignments, Transfers, and Maintenance mutations. Typecheck, build, and import checks passed. Mocked checks covered filtered pagination, full CSV data retrieval, registration validation, lookups, and operation payloads. Live filter, edit, and detail interactions remain unverified. |
| 10 | Software Licenses | Implemented. The table, drawer, license forms, key reveal, and seat actions have separate files. Named hooks and services preserve query scopes and seat behavior. Raw keys entered or revealed by the forms stay out of the query and mutation caches. Typecheck and build passed. Mocked checks covered viewer restrictions, masking, expiry and full-seat guards, revoked-seat queries, operation payloads, and cache refresh. Live dialogs and audit-log delivery remain unverified. |
| 11 | Administration catalog and asset-use policy | Implemented. The catalog and version history have separate page entries and named hooks and services. Typecheck and build passed. Mocked checks covered catalog views and CRUD, active manager options, manufacturer suggestions, linked-record delete blockers, policy version history, publishing, and conflict refresh. Live dialog interactions and backend enforcement remain unverified. |
| 12 | Users and Accounts | Implemented. Users and Accounts have separate public entry points. Directory and detail queries, account changes, and password reset use named hooks and services. Typecheck and build passed. Mocked checks covered pagination, export, role and Super Admin controls, assignment entry, account changes, and keeping temporary passwords out of the query and mutation caches. Live password dialogs and forced sign-in after reset remain unverified. |
| 13 | My Profile | Implemented. General, Security, and Preferences are separate components. Profile reads and name updates use hooks and a service, and the existing Auth password form and Accounts display are reused. Mocked checks covered rendering, validation, failed and successful updates, session synchronization, and directory cache invalidation. Live password change and theme interactions remain unverified. |
| 14 | Notifications | Implemented. The inbox and header bell use named hooks and services. The existing event-to-cache mappings and signed-in socket lifecycle remain in the Notifications hook. Typecheck and build passed. Mocked checks covered pagination and filters, bell link and badge cap, read actions and cache refresh, socket connect and reconnect callbacks, mapped events, and disconnect. Live Socket.IO delivery and browser interactions remain unverified. |
| 15 | Dashboard | Implemented. The page composes KPI, action, activity, and asset-search components. Named TanStack hooks and HTTP services preserve the existing query keys, request parameters, and shared badge reads. Typecheck, production build, and Dashboard import checks passed. Mocked checks covered the role-based approval banner, badge queries, workflow links, audit activity controls, and date formatting. Live asset search and keyboard interactions, drawer focus, and the audit detail dialog remain unverified. |
| 16 | Reports | Implemented. The lazy page uses named query hooks and HTTP services. Charts and the CSV preview have dedicated components. Typecheck, production build, and Reports import checks passed. Mocked checks covered all six report requests, filter parameters, lookup pagination, query retry, chart rendering, maintenance drill-down controls, and CSV contents and download. Live tab and filter changes, chart hover, the asset detail drawer, and browser download remain unverified. |
| 17 | Audit Logs | Implemented. The public entry point exposes the lazy page, shared event details, and Inventory's asset activity hook. Named hooks and services preserve filters, pagination, and cache keys. Typecheck, production build, and Audit import checks passed. Mocked checks covered filtered requests, retry, CSV pagination and values, event details, and the Dashboard activity controls. Live filter changes, drawer interactions and focus restoration, and browser CSV downloads remain unverified. |
| 18 | Shared code and final review | Implemented. Moved Administration and Reports components to their owners, placed shared asset records in `src/lib`, and removed unused Notification copies and the unused `useRecords` hook. Verification covered the cross-feature lifecycle with mocked responses and socket events. See the final review below for files and remaining live checks. |

## Verification for every checkpoint

- Run `bun run typecheck` and `bun run build` from `frontend/`. Check changed imports for broken references, circular dependencies, and files left behind by moves.
- Review the affected screen with representative roles and data. Check loading, empty, failure, retry, and success states. Record any browser or live backend checks that could not run.
- For mutations, compare endpoint, method, payload, query keys, invalidation scope and timing, and error feedback. Confirm that the relevant Socket.IO events still invalidate the same caches.
- Preserve URLs, layout, status labels, forms, role gates, data scope, API contracts, and pagination. Leave backend and dependency changes outside this plan.
- Report the files changed and the checks completed. Pause for review before the next checkpoint.

For final smoke testing, trace the connected workflow **request → approval → assignment → receipt → return → inspection → inventory update**, with a second case that routes a damaged asset into Maintenance. Verify that Dashboard, My Assets, and Notifications reflect the updates.

## Final review

TypeScript passed with unused local and parameter checks enabled. The production build and frontend import checks passed. Every feature root has `index.ts` as its only direct file. The import scan found no imports that bypass a feature's public entry point or cycles among eager imports.

Mocked smoke checks exercised route access, request creation and approval, assignment and receipt confirmation, return receipt and inspection, and Inventory status after completion. The damaged-return case covered its incident report and a linked corrective maintenance task. The checks also exercised Dashboard totals, My Assets custody and receipt data, Notifications unread counts, and the socket event handlers that invalidate those caches. Live browser interactions, backend transitions, and Socket.IO delivery remain unverified.

Shared table, form, drawer, and navigation utilities still have live callers across features. `record-action.tsx` continues to provide shared forms and their mutation handling.

### Checkpoint 18 files

Paths are relative to `frontend/`.

| Change | Files |
| --- | --- |
| Moved | `src/shared/administration-layout.tsx` → `src/layouts/AdministrationLayout.tsx`; `src/shared/chart-tooltip.tsx` and `src/shared/status-donut.tsx` → `src/features/reports/components/ChartTooltip.tsx` and `StatusDonut.tsx`; `src/services/assets.ts` → `src/lib/asset-records.ts`. |
| Deleted | `src/shared/notification-link.tsx`, `src/hooks/use-notification-socket.ts`. |
| Modified | `src/app/router.tsx`, `src/features/reports/components/ReportCharts.tsx`, `src/shared/workflow-ui.tsx`, and this plan. |
| Removed unused imports | `src/features/administration/pages/CatalogPage.tsx`, `src/features/licenses/components/LicenseDrawer.tsx`, `src/features/my-assets/lib/my-assets.types.ts`, and `src/features/users/components/UserRecords.tsx`. |

The shared asset record move changed imports in these files under `src/features/`.

| Feature | Files |
| --- | --- |
| Assignments | `components/AssignAssetDialog.tsx`, `services/assignments.service.ts` |
| Audit | `services/audit.service.ts` |
| Dashboard | `services/dashboard.service.ts` |
| Inventory | `components/asset-actions.tsx`, `asset-detail-panels.tsx`, `inventory-filter-popover.tsx`, `inventory-row-actions.tsx`, `InventoryTable.tsx`, `register-asset.tsx`, `lib/inventory.schema.ts`, `pages/InventoryPage.tsx`, `services/inventory.service.ts` |
| Maintenance | `components/ReviewReport.tsx`, `components/TaskForms.tsx`, `services/maintenance.service.ts` |
| Requests | `services/requests.service.ts` |
| Returns | `components/ReturnInspection.tsx`, `lib/returns.schema.ts` |
| Transfers | `services/transfers.service.ts` |
