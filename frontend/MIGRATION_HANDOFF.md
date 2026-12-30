# AssetFlow frontend migration handoff

## Migration status

**All 27 checkpoints are implemented.** See the [frontend README](README.md#frontend-migration-progress) for the tracker and remaining verification gaps.

## Completed work

- Admin screens are implemented through Asset Use Policy. [Departments](src/features/admin/departments/page.tsx) is the structural reference.
- Inventory list opens from [`inventory/page.tsx`](src/features/inventory/page.tsx). Asset Details has its own [page and components](src/features/inventory/asset-details/page.tsx). The router lazy-loads both directly. Keep the existing `form-dialog.tsx` for actions on existing assets and `register-asset/dialog.tsx` for creating assets. The user approved keeping both names.
- All Requests, Approvals Queue, and My Requests are implemented. The combined Requests entry is [`requests/page.tsx`](src/features/requests/page.tsx). The old `pages/` folder and `index.ts` were removed. `all-requests/components/fulfillment.tsx` belongs to All Requests. The review drawer, approval display, and cancellation dialog still have active consumers across screens.
- Assignments now opens from [`assignments/page.tsx`](src/features/assignments/page.tsx). Its components separate the toolbar, table, columns, row menu, and detail sheet. The screen uses the centralized assignment hooks. Typecheck and production build passed. Interactive browser verification remains open.
- Returns & Inspections opens from [returns/page.tsx](src/features/returns/page.tsx). The toolbar, table, row actions, forms, inspection, and sheet map to visible parts of the screen. The sheet has separate details and stage actions. The route supports existing `?return=<id>` links. Consumers import the shared assignment return action, status, and types directly.
- For Returns, the route and feature dependency graph passed a targeted typecheck, Vite built a production bundle, and mock render checks covered the open/completed filters, ID and menu controls, overdue indicators, and all five return states. Full `bun run typecheck` and `bun run build` hit the same 26 legacy TypeScript diagnostics reproduced before this checkpoint. Interactive Returns verification remains open because the browser could not reach the local mock server.
- The shared Maintenance route now opens from [maintenance/page.tsx](src/features/maintenance/page.tsx). [Maintenance Tasks](src/features/maintenance/tasks/page.tsx) owns the task filters, paging, and detail selection. It keeps task ID links and the existing action dialogs, with the sheet actions in its footer. Damage & Loss still calls the shared task forms for report-linked work. Targeted typecheck, Vite bundling, and mock render checks passed. Full commands reproduced the 26 baseline diagnostics. Interactive Maintenance verification remains open.
- [Damage & Loss](src/features/maintenance/damage-loss/page.tsx) owns its filters, pagination, sort, and report selection. Report creation and review share `form-dialog.tsx`, which also supplies `ReportIncident` to other screens. Targeted typecheck, Vite bundling, and mock render checks passed. Interactive Damage & Loss verification remains open.
- [Transfers](src/features/transfers/page.tsx) has the same six component files as Maintenance Tasks. The page keeps `?transfer=<id>` links and reads details from the full list, so a linked transfer can open even when a status filter hides its row. Creation and the receipt and cancel confirmations share `form-dialog.tsx`. Inventory imports the transfer type directly. Targeted typecheck, Vite bundling, and mock checks passed. Interactive Transfers verification remains open.
- [Software Licenses](src/features/licenses/page.tsx) uses the software name as the details trigger and keeps the license forms and seat dialogs in `form-dialog.tsx`. The sheet keeps the masked-key section and the existing management controls. The assigned-users table has its own component because it has independent paging and seat revocation. Targeted typecheck, Vite bundling, and mock checks passed. Interactive Software Licenses verification remains open.
- The Departments sheet split is applied across the completed screens. All Requests and Approvals Queue share one request review sheet. Inventory’s Lifecycle & Audit sheet separates its records from the wrapper and has no sheet actions. Routed typecheck, Vite bundling, and mock rendering passed after the sheet reorganization.
- [My Assets](src/features/my-assets/page.tsx) now uses a dedicated toolbar, table, columns, and row menu. The asset tag opens the details sheet. Its page, details, and actions follow the Departments split, and its receipt, return, and incident actions are in the footer. The original ownership checks and Active Assets and Assignment History tabs are preserved. Targeted typecheck, Vite bundling, and mock checks passed. Interactive My Assets verification remains open.

- [Audit Logs](src/features/audit/page.tsx) uses a dedicated toolbar, columns, and read-only sheet. It keeps server-side filters and pagination, selection and all-matching CSV export, and links to assets and Reports. Dashboard still uses the audit sheet, and Inventory still uses the centralized audit activity hook. Routed typecheck, Vite bundling, and mock checks passed. The full typecheck reproduced the same 22 pre-existing diagnostics. Browser verification remains open.
- [Reports](src/features/reports/page.tsx) has an explicit toolbar, summary columns and table, and CSV preview dialog. In the maintenance summary, the asset tag links directly to Asset Details. The six views use the centralized Reports hooks and service. Typecheck, production build, and mock checks passed. Browser verification remains open.
- [User Details](src/features/admin/users/user-details/page.tsx) and Reports store the selected tab in the `tab` query parameter. Opening Asset Details and using Back restores the originating tab. A router check verified both paths. Missing or invalid values fall back to Assigned Assets and Overview respectively.
- [Dashboard](src/features/dashboard/page.tsx) uses direct imports for metrics, action items, asset search, and recent activity. The existing Audit Logs sheet displays recent events, and Dashboard manages selection and focus restoration locally. Dashboard queries and API calls use the centralized hooks and service.
- [Notifications](src/features/notifications/page.tsx) uses direct imports for the toolbar and inbox table. It keeps server-side filtering, sorting, and pagination, and uses the centralized list and read hooks. The row body stays inert and the Mark read button updates a single notification.
- [My Profile](src/features/profile/page.tsx) uses direct imports for General, Security, and Preferences. It preserves the existing account summary, name form, shared password form, theme options, and centralized profile hooks and service.
- [Sign Receipt](src/features/sign-receipt/page.tsx) has its own screen folder with receipt details and signature components. The existing `/sign` route and assignment links use the centralized assignment hooks and service. Receipt rendering and request payloads passed mock checks.
- [Login](src/features/login/page.tsx) has its own screen folder. It imports the demo-account picker directly and uses the shared auth card, schema, and centralized auth hooks. The `/login` route preserves the existing redirects for required password changes and My Assets.
- [Change Password](src/features/change-password/page.tsx) has its own screen entry. The mandatory route and optional My Profile form share the existing password form and centralized auth hooks. The `/change-password` route guard is preserved.
- Shared cleanup removed orphaned screen copies, dead record and workflow wrappers, `useRowDetails`, the retired catalog hook and service, and empty source directories. The active license form, record mutation hook, row menus, and workflow filters still have consumers. Typecheck, production build, and license and maintenance smoke checks passed.

## Migration conventions

- Put the main screen in `page.tsx` at the feature root. Give a distinct secondary route its own folder and `page.tsx`. Import pages, components, and types directly from their source files. Keep lazy route imports in the router. All frontend `index.ts` barrels have been removed.
- Use short, lowercase kebab-case component names. Keep column definitions in `columns.tsx`, table rendering in `table.tsx`, filters and actions in `toolbar.tsx`, and form dialogs in `form-dialog.tsx` where the screen needs them.
- Use Assignments as the reference for naming files after visible parts of the screen. Keep small, related components together. Split out longer sections such as inspection forms when that makes the parent easier to read.
- Use local React state for selections, dialogs, and filters. Reuse existing centralized hooks, services, and UI primitives. Keep page-specific logic explicit and avoid introducing generic record wrappers or new custom hooks for this refactor.
- Keep hooks and API services in `frontend/src/hooks` and `frontend/src/services`. Removing duplicate copies and updating legacy imports cleared the earlier full-typecheck diagnostics.
- Keep Login and Change Password in their own screen folders. Shared auth components, types, schemas, and route guards live in `frontend/src/shared/auth`.
- Preserve route URLs, authorization, query keys, pagination behavior, exports, linked views, and backend contracts. The Inventory and Users lists use server-side pagination. Confirm each remaining screen’s behavior before changing it.
- On Assignments and similar workflow tables, retain row hover and keep the row body inert. The record ID opens the detail sheet. The three-dot menu opens action dialogs. Keep available actions in the sheet footer, preserve keyboard focus restoration, and opt the ID button out of any full-row CSS click target.
- Check route, feature, and development-entry consumers before deleting shared files.

### Sheet structure

Use [Admin → Departments](src/features/admin/departments/components/sheet) as the reference. Split sheet files by responsibility, even when the files are short.

| File | Responsibility |
| --- | --- |
| [`sheet/page.tsx`](src/features/admin/departments/components/sheet/page.tsx) | The entry imported by the screen. Composes the sheet header, body, and footer. Wires open and close behavior and restores focus. |
| [`sheet/details.tsx`](src/features/admin/departments/components/sheet/details.tsx) | Renders the selected record’s read-only fields, formatting, and links in the sheet body. |
| [`sheet/actions.tsx`](src/features/admin/departments/components/sheet/actions.tsx) | Renders the sheet’s footer buttons, calls the callbacks it receives, and reflects action availability and pending state. |

The screen owns record selection, mutation handlers, and form dialog state. Keep row menus in `components/row-actions.tsx` and form dialogs in `components/form-dialog.tsx`. Add `actions.tsx` when the sheet has its own actions. Keep substantial sheet-only sections, such as the assigned-users table, in `components/sheet/`.

## Dashboard verification

- `bun run typecheck` and `bun run build` passed.
- Mock rendering covered role access, approvals, loading states, metrics, queue links, the Risks deep link, and the audit trigger.
- Browser checks covered the Risks tab and its links, asset search through the asset drawer, opening and closing a recent audit event, and opening the assignment and registration dialogs. Form submissions and keyboard focus restoration remain unverified.

## Open verification and follow-ups

The tracker records open browser checks. The scratch overlay preview still references two retired transfer modules. The two recorded Departments follow-ups are description clearing and the create/update response types.
