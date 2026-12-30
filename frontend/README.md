# AssetFlow frontend

## Frontend migration progress

For the next conversation, start with the [migration handoff](MIGRATION_HANDOFF.md).

**20 of 27 checkpoints implemented**, including the Departments reference screen. Dashboard is next. Each screen is a separate review checkpoint. `Done` means the implementation is ready for review. Browser verification is tracked separately.

| # | Checkpoint | Status |
|---:|---|---|
| 1 | [Admin → Departments](src/features/admin/departments/page.tsx) | Done. Reference screen |
| 2 | [Admin → Categories](src/features/admin/categories/page.tsx) | Done |
| 3 | [Admin → Models](src/features/admin/models/page.tsx) | Done |
| 4 | [Admin → Users directory](src/features/admin/users/page.tsx) | Done |
| 5 | [Admin → User Details](src/features/admin/users/user-details/page.tsx) | Done |
| 6 | [Admin → Asset Use Policy](src/features/admin/asset-use-policy/page.tsx) | Done |
| 7 | [Inventory → Asset List](src/features/inventory/page.tsx) | Done |
| 8 | [Inventory → Asset Details](src/features/inventory/asset-details/page.tsx) | Done |
| 9 | [Requests → All Requests](src/features/requests/all-requests/page.tsx) | Done |
| 10 | [Requests → Approvals Queue](src/features/requests/approvals-queue/page.tsx) | Done |
| 11 | [My Requests](src/features/my-requests/page.tsx) | Done |
| 12 | [Assignments](src/features/assignments/page.tsx) | Done |
| 13 | [Returns & Inspections](src/features/returns/page.tsx) | Done. Full typecheck blocked by diagnostics in legacy files |
| 14 | [Maintenance Tasks](src/features/maintenance/tasks/page.tsx) | Done. Browser verification open |
| 15 | [Damage & Loss](src/features/maintenance/damage-loss/page.tsx) | Done. Browser verification open |
| 16 | [Transfers](src/features/transfers/page.tsx) | Done. Browser verification open |
| 17 | [Software Licenses](src/features/licenses/page.tsx) | Done. Browser verification open |
| 18 | [My Assets](src/features/my-assets/page.tsx) | Done. Browser verification open |
| 19 | [Audit Logs](src/features/audit/page.tsx) | Done. Browser verification open |
| 20 | [Reports](src/features/reports/page.tsx) | Done. Browser verification open |
| 21 | [Dashboard](src/features/dashboard/page.tsx) | Done. Ready for review |
| 22 | [Notifications](src/features/notifications/page.tsx) | Done. Ready for review |
| 23 | [My Profile](src/features/profile/page.tsx) | Done. Ready for review |
| 24 | [Sign Receipt](src/features/sign-receipt/page.tsx) | Done. Ready for review |
| 25 | [Login](src/features/login/page.tsx) | Done. Ready for review |
| 26 | [Change Password](src/features/change-password/page.tsx) | Done. Ready for review |
| 27 | Shared cleanup | Done |

Earlier checkpoints passed typecheck and production build at the time they were recorded. Asset List passed mocked checks for pagination, full export, asset links, and action validation. Asset Details passed mocked checks for navigation, lifecycle sections, action visibility, and form validation. All Requests and Approvals Queue passed mocked checks for status filtering, ID-only detail triggers, review permissions, and list paging. My Requests passed mocked checks for ID-only detail triggers, owner-only cancellation, approver data, and create/cancel API calls. Assignments passed typecheck and production build. Interactive browser verification for Assignments remains open. Live browser verification is partial across the migration and remains open for Inventory and Requests. Departments still has two recorded follow-ups covering description clearing and create/update response types. Returns & Inspections passed targeted typecheck and Vite production bundling. Mock render checks covered stage filters, ID and menu controls, overdue states, and all five return stages. Interactive Returns verification remains open because the browser could not reach the local mock server. Full typecheck and build report the same 26 legacy TypeScript diagnostics present before the migration. Maintenance Tasks passed targeted typecheck, Vite production bundling, and mock render checks for status filters, the ID and menu controls, technician and operator permissions, and sheet-footer actions. The full commands reproduced the same 26 baseline diagnostics. Interactive Maintenance verification remains open. Damage & Loss passed targeted typecheck, Vite bundling, and mocked checks for report status links, operator access, ID and menu controls, linked tasks, and incident eligibility. The full commands still report 22 baseline TypeScript diagnostics after Assignments cleanup. Interactive Damage & Loss verification remains open. Transfers passed targeted typecheck, Vite bundling, and mocked checks for filters, pagination, linked details, and confirmation visibility. The full typecheck and build still hit 22 baseline diagnostics. Interactive Transfers verification remains open. Software Licenses passed targeted typecheck, Vite bundling, and mocked checks for list controls, expiry, key masking, role-specific seat actions, and assigned-user paging. The full commands still report 22 pre-existing TypeScript diagnostics. Interactive Software Licenses verification remains open. My Assets passed targeted typecheck, Vite bundling, and mocked checks for tabs, ownership, asset tag and menu controls, receipt links, pending returns, and sheet footer actions. Full commands still report 22 baseline TypeScript diagnostics. Interactive My Assets verification remains open. Update this table after each checkpoint and record any verification gaps before moving on.

Audit Logs passed routed typecheck, Vite bundling, and mock checks for filters, the event detail trigger, before/after values, inventory links, and paged CSV export. Browser verification remains open.

Reports passed typecheck, production build, and mock checks for the six tabs, filter controls, maintenance asset links, CSV formatting, and request parameters. Browser verification remains open.

Dashboard passed typecheck, production build, and mock rendering. Browser checks covered the Risks tab and its links, asset search through the asset drawer, opening and closing a recent audit event, and opening both asset dialogs. Form submissions and keyboard focus restoration remain unverified.

Notifications passed typecheck, production build, and mock checks for inbox rendering, filter parameters, and read endpoints. The inbox loaded in the browser. Interactive filter and read-action checks remain open.

My Profile passed typecheck, production build, and mock checks for account details, loading, the three settings sections, name validation, and profile API requests. Interactive browser verification remains open.

Sign Receipt passed typecheck, production build, and mock checks for loading, invalid and failed receipt loads, signed and unsigned views, policy formatting, form validation, and receipt API requests. Interactive browser verification and live signing remain open.

Login passed typecheck, production build, and mock checks for the form, demo-account controls, validation, and auth API requests. Interactive browser sign-in and redirect verification remain open.

Change Password passed typecheck, production build, and mock checks for required-route access, the optional form in My Profile, validation, and change-password and sign-out requests. Live password changes and the post-submit redirect remain unverified.

Shared cleanup removed 82 orphaned source files, 19 empty directories, and unused record, table, and filter exports. The dependency check included lazy routes and type imports. Typecheck, production build, and smoke checks for license controls and maintenance views passed. The scratch overlay preview has two pre-existing unresolved transfer imports.

Frontend hooks and API services live in `src/hooks` and `src/services`. Consolidating the restored copies and correcting old imports cleared the 22 earlier TypeScript diagnostics. Full `bun run typecheck` now passes.

## Local development

From this directory, run:

```powershell
bun install
bun run dev
```

Start the existing backend and its PostgreSQL database using the repository setup guide. Vite serves on port 5173 and forwards `/api` and `/socket.io` to `http://localhost:5000`. Set `ASSETFLOW_API_TARGET` before starting Vite to target a different local backend. Set the backend `CLIENT_URL` to the browser origin when using a custom host or port.

Open `/__components` in development for the light and dark component preview. Production builds exclude the preview.

```powershell
bun run typecheck
bun run build
```

Serve the contents of `dist/` on the same origin as the API. Route `/api` to Hono and `/socket.io` to Socket.IO with websocket upgrades, then fall back to `index.html` for SPA routes. Use HTTPS and set `CLIENT_URL` to the deployed origin.
