# AssetFlow responsiveness plan

Each row tracks implementation and browser verification separately. Source findings are risks until reproduced in the browser. Record the outcome before moving to the next approved screen or batch.

For tables in the remaining screens, reuse the compact workspace pattern where it fits the workflow. Below 1024 px, use the workspace title, compact top actions and filters, and First, Previous, Next, and Last controls. Keep numbered pagination and item totals on desktop, and use the table inset even when the last page has only a few records. Keep the most important fields visible and provide access to secondary fields through the existing details and export.

| Batch | Screen and route | Source-audit risk | Planned improvement | Implemented | Browser verified |
| --- | --- | --- | --- | --- | --- |
| 1 | Dashboard `/dashboard` | Chrome confirmed a 224 px sidebar at 1024 px and a viewport-based triage split | Adapt navigation, size the grid and KPIs to available space, and reflow the donut legend and activity | [x] | [x] |
| 1 | Inventory `/inventory` | Chrome measured 803 px of table overflow at 320 px with long fixture values | Prioritize columns, reflow filters, and fit the registration form and table controls | [x] | [x] |
| 1 | Requests & Approvals `/requests` | Chrome measured 1043 px of table overflow in All Requests and 1274 px in Approvals at 320 px | Prioritize columns, reflow both tabs and filters, and verify creation, review, and fulfillment dialogs | [x] | [x] |
| 2 | Assignments `/assignments` | Chrome measured 896 px of table overflow at 320 px before changes, and the detail dialog split fields at narrow widths | Use the compact table pattern, prioritize custody fields, and reflow receipt details and form options | [x] | [x] |
| 2 | Returns & Inspections `/returns` | Chrome reproduced substantial horizontal table scrolling with long return reasons, and the inspection controls used viewport-based columns | Prioritize return status and overdue details, reuse the compact pager, and adapt forms and record details to dialog width | [x] | [x] |
| 2 | Maintenance `/maintenance` and `/maintenance?tab=damage` | Chrome measured more than 700 px of horizontal table overflow in each tab at 320 px | Reflow tabs and filters, prioritize queue columns, and fit task and incident dialogs | [x] | [x] |
| 3 | Transfers `/transfers` | Chrome measured 1242 px of horizontal table overflow at 320 px with long route names | Prioritize the asset, destination, and status, reuse the compact pager, and reflow the creation form and receipt drawer | [x] | [x] |
| 3 | Software Licenses `/licenses` | Three fixed summary columns and an embedded seat table | Adapt summary columns and test drawer scrolling and seat controls | [x] | [x] |
| 3 | Reports `/reports` | Fixed chart header tracks and crowded filter and export rows | Reflow chart headers, compact the filters and toolbar, and reuse compact pagination | [x] | [x] |
| 4 | Audit Logs `/audit` | Description and value cells have large minimum widths | Prioritize event identity, keep full values in details, and contain table scrolling | [x] | [x] |
| 4 | Asset Details `/inventory/:id` | Activity uses a viewport height cap beside operational tabs | Apply split layout only when both panels fit and verify focus and scroll in tabs | [x] | [x] |
| 4 | User Details `/admin/users/:id` | Many detail tabs and embedded tables | Reflow tabs and profile metadata and verify nested controls | [x] | [x] |
| 5 | My Assets `/my/assets` | Dense custody and history tables and two-column receipt metadata | Prioritize custody actions and stack metadata when narrow | [x] | [x] |
| 5 | My Requests `/my/requests` | Request reasons set a minimum column width and details use two columns | Prioritize ID and status and reflow detail fields | [x] | [x] |
| 5 | My Profile `/me` | Three tab labels compete and security forms need short-height coverage | Preserve readable tabs and verify field and action alignment | [x] | [x] |
| 6 | Notifications `/notifications` | Long notification text and timestamps can crowd actions | Wrap messages and reflow status and read actions | [x] | [x] |
| 6 | Sign-in `/login` | Auth shell uses a viewport-height layout with internal scrolling | Verify keyboard access, demo account picker, and submit on short screens | [ ] | [ ] |
| 6 | Change Password `/change-password` | Validation hints add height to the shared auth card | Fit hints and controls and keep submit reachable with the keyboard | [ ] | [ ] |
| 7 | Sign Receipt `/sign` | Narrow inset and two-column metadata share space with policy and form | Reflow metadata and verify consent and signing actions | [ ] | [ ] |
| 7 | Admin Users `/admin/users` | Directory filters, role badges, and admin controls compete for width | Prioritize account identity and reflow export and account actions | [ ] | [ ] |
| 7 | Departments `/admin/departments` | Admin tab strip and catalog actions share a toolbar | Reflow shared catalog tools and verify long manager and department labels | [ ] | [ ] |
| 8 | Roles `/admin/roles` | Role table and permission list split at a viewport breakpoint | Split only when both panels fit and keep permission controls reachable | [ ] | [ ] |
| 8 | Locations `/admin/locations` | Long address values can widen catalog cells | Prioritize location identity and keep addresses readable in details | [ ] | [ ] |
| 8 | Categories `/admin/categories` | Hierarchy and description can crowd catalog actions | Reflow parent labels, filters, and the category form | [ ] | [ ] |
| 9 | Models `/admin/models` | Long hardware labels and category filters compete for width | Wrap model names and reflow catalog filters and form | [ ] | [ ] |
| 9 | Asset Use Policy `/admin/receipt-policy` | Publication controls sit alongside potentially long policy text | Reflow policy text and controls and verify the editor at short heights | [ ] | [ ] |

The Maintenance batch includes `/maintenance?tab=damage`. The Requests & Approvals batch includes `/requests?tab=approvals`.

Entry points and redirects include `/` (Dashboard or My Assets by role), `/admin` (first permitted admin screen), `/approvals`, `/damage`, `/admin/assets/:id?`, and `/my/profile`. The development-only `/__components` preview and shared loading, error, access-denied, and not-found states are regression checks outside the 26-screen total.

## Batch 1 checklist

- [x] Capture pre-change Chrome layouts at 320, 1024, and 1440 px, and compare the desktop layout at 1920 px.
- [x] Verify Dashboard, Inventory, and both request views in light and dark at 320, 375, 430, 768, 1024, 1280, 1440, and 1920 px.
- [x] Exercise navigation, search, filters, pagination, selection, exports, overlays, and in-scope actions on short viewports and desktop.
- [x] Smoke-test Assignments, Asset Details, Admin Users, and My Requests for shared regressions.
- [x] Record typecheck, production build, lint availability, and whitespace check.
- [x] Record coverage limits and stop for approval before batch 2.

### Batch 1 results

- Chrome and Playwright passed 64 view, width, and theme combinations with intercepted API fixtures. The checks covered page and table overflow, header bounds, sidebar width, KPI columns, and table column visibility. The final fixture tables fit their containers at all eight widths.
- Workflow checks passed at 320×560, 1024×600, and 1440×900. Coverage included drawer and review focus restoration, dashboard queue links and asset search, Inventory filters, pagination, CSV, all four row menus and dialogs, registration, both request tabs, manager-only approvals, request creation, approval, and fulfillment. Registration, review, and fulfillment were checked against fixture HTTP responses.
- Shared-shell smoke checks covered Assignments, Asset Details, Admin Users, and My Requests at 375, 1024, and 1440 px. A long model and serial fixture reproduced horizontal overflow inside Asset Details at 375 px before and after the batch. Its page-specific layout is scheduled for batch 4.
- TypeScript, production build, and `git diff --check` passed. The build reported dependency annotation and bundle-size warnings. The frontend has no lint script or configuration.
- Progress is **3 of 26**. Batch 2 is Assignments, Returns & Inspections, and Maintenance, including the damage tab.

### Batch 1 follow-up

- Inventory, All Requests, and Approvals Queue use First, Previous, Next, and Last controls below 1024 px. The compact footer keeps the page-size control and announces the current page to assistive technology. Visible item totals and numbered page buttons start at 1024 px.
- Short result sets fill the workspace table inset again, with the existing minimum viewport height on short screens. The smaller layout keeps the title in the workspace header, hides the duplicate heading and description visually, and reduces the filter and footer spacing.
- The top workspace action buttons use smaller labels and controls below 1024 px. The Chrome regression checks cover the compact controls, delayed inventory page loads, and the last-page inset.

### Batch 1 files

| Area | Files relative to `frontend/src/` |
| --- | --- |
| Layout and shared UI | `layouts/stitch-workspace.tsx`, `components/ui/table.tsx`, `components/data-table/table-pagination.tsx`, `shared/workflow-ui.tsx`, `shared/status-donut.tsx`, `shared/asset-quick-search.tsx` |
| Dashboard | `features/dashboard/dashboard.css`, `features/dashboard/pages/dashboard-workspace.tsx`, `features/dashboard/components/dashboard-panels.tsx` |
| Inventory | `features/inventory/pages/inventory-workspace.tsx`, `features/inventory/components/register-asset.tsx`, `features/inventory/components/inventory-row-actions.tsx` |
| Requests & Approvals | `features/requests/pages/requests-workspace.tsx`, `features/requests/pages/requests.tsx`, `features/requests/pages/approvals.tsx`, `features/requests/requests.ts`, `features/requests/components/create-asset-request.tsx`, `features/requests/components/review-dialog.tsx` |

### Batch 2 — Assignments

- At narrow widths the table pairs the asset tag with the assignment ID and keeps the employee, selection, status, and overdue indicator visible. Dates and additional asset and employee information appear as the table widens. Full custody information and CSV columns remain available.
- Chrome passed all eight widths in both themes with fixture records. The final table had no horizontal overflow in the tested layouts. Workflow checks covered filters, pagination and the last-page inset, CSV export, direct and approved-request assignment, receipt-link delivery, receipt confirmation, and the shared Assign Asset dialog on User Details. These were browser checks with intercepted API responses.
- Updated `features/assignments/pages/assignments.tsx` and `features/assignments/components/assignment-form.tsx` under `frontend/src/`. Progress is **4 of 26**. Returns & Inspections is next, followed by Maintenance.

### Batch 2 — Returns & Inspections

- On mobile and tablet, the workspace title replaces the duplicate heading, actions and filters use the compact controls, and the table footer keeps First, Previous, Next, Last, and the page-size selector. The table keeps its inset on short pages and shows return ID, asset tag, employee, status, and overdue information at narrow widths. The detail dialog and CSV preserve the secondary fields.
- Chrome passed layout checks at all eight widths in both themes with no horizontal overflow in the tested table or workspace. Fixture-backed browser checks exercised intake, filters, pagination, CSV, physical receipt, inspection routing, completion, cancellation, and deep-link focus restoration. The routing choices were also tested at four short mobile sizes from 320×480 to 430×520. Requests details passed a shared component smoke check.
- TypeScript, production build, and `git diff --check` passed. The build emitted dependency annotation and bundle-size warnings. The frontend has no lint script.
- Updated `features/returns/pages/returns.tsx`, `features/returns/components/return-dialog.tsx`, and `shared/asset-ui.tsx` under `frontend/src/`. Progress is **5 of 26**. Stopped after this screen. Maintenance is next.

### Batch 2 — Maintenance

- Both tabs use compact actions and filters, First / Previous / Next / Last pagination, and the full table inset on short pages. At narrow widths, the task table keeps the task ID, asset, technician, and status in view. The damage queue keeps the report ID, asset, reporter, report type, and status in view. Secondary fields remain available in the record dialogs and the existing task CSV.
- Chrome passed 32 combinations across both tabs, eight viewport widths, and both themes. The page and tables had no horizontal overflow with the fixture records. Workflow checks at 320×560, 768×650, 1024×600, and 1440×900 covered task filters and CSV, both pagers and last-page insets, task creation and updates, technician assignment, incident submission and review, and creation of a related task. The technician-only view and shared components on Inventory and My Assets passed fixture-backed smoke checks.
- TypeScript, production build, and `git diff --check` passed. The build emitted dependency annotation and bundle-size warnings. The frontend has no lint script.
- Updated `features/maintenance/pages/maintenance.tsx`, `features/maintenance/components/damage-reports.tsx`, `features/maintenance/components/maintenance-task-actions.tsx`, `features/maintenance/components/report-incident.tsx`, `shared/record-action.tsx`, `shared/workflow-ui.tsx`, and `features/dashboard/dashboard.css` under `frontend/src/`.
- Progress is **6 of 26**, completing batch 2. Work stopped after Maintenance. The next planned screen is Transfers.

### Batch 3 — Transfers

- Transfers uses the compact toolbar, filters, and First / Previous / Next / Last pager on mobile and tablet. Short pages fill the table inset. The narrow table pairs the transfer ID and asset tag and keeps destination and status visible. Source, dates, and initiator remain available in the transfer drawer.
- The creation form wraps long option labels and stacks the destination fields when the dialog is narrow. The drawer keeps receipt and cancellation controls reachable while its contents scroll.
- Chrome passed all eight widths in both themes with no horizontal overflow in the tested layouts. Fixture-backed workflow checks at 320×560, 768×650, 1024×600, and 1440×900 covered filters, pagination, the last-page inset, row and deep-link focus restoration, transfer creation, receipt confirmation, and cancellation.
- TypeScript, production build, and `git diff --check` passed. The build emitted dependency annotation and bundle-size warnings. The frontend has no lint script.
- Updated `features/transfers/pages/transfers.tsx` and `features/transfers/components/transfer-actions.tsx` under `frontend/src/`. Progress is **7 of 26**. Work stopped after Transfers.

### Batch 3 — Software Licenses

- Mobile and tablet use compact actions and filters, four-button pagination, and the full inventory table inset on short pages. License name, status, and available seats stay visible. The seat drawer keeps assignee, status, and actions accessible, with assignment history grouped under the assignee on narrow screens.
- Chrome passed all eight widths in both themes using API fixtures. Checks covered inventory overflow, first and last pages, the masked key, the seat drawer, and employee selection in Assign Seat. Live license changes were outside this verification. TypeScript, production build, and whitespace checks passed.
- Updated the license workspace and seat form under `frontend/src/features/licenses`. Progress is **8 of 26**. Work stopped after Software Licenses.

### Batch 3 — Reports

- Reports uses compact actions, filters, tabs, and First / Previous / Next / Last pagination on mobile and tablet. Chart headers can wrap at smaller viewport widths. Detailed report tables preserve every column with scrolling contained in the table when needed.
- Chrome fixture checks covered all six views at eight viewport widths in both themes, verified page-level overflow and last-page navigation, and downloaded CSV from the preview at 320 and 768 px. TypeScript, production build, and whitespace checks passed.
- Progress is **9 of 26**. Batch 3 is complete. Work stopped after Reports.

### Batch 4 — Audit Logs

- Audit Logs uses compact filters and actions and First / Previous / Next / Last pagination on mobile and tablet. Narrow rows prioritize the event ID, asset, and event type. The detail dialog keeps the full event and stacks previous and new values on phones.
- Fixture-backed Chrome checks passed at all eight widths in both themes, covering first and last pages, the detail dialog, focus restoration, and selected-event CSV export at 320 and 768 px. TypeScript and the production build passed.
- Progress is **10 of 26**. Work stopped after Audit Logs.

### Scrollable tab strips

Reports, Administration, My Assets, Maintenance, Requests, Dashboard, My Profile, Asset Details, and User Details keep their tabs or section links on one row and scroll horizontally as needed. Chrome verified keyboard scrolling and activation in Reports, and checked all nine strips at 320 px for a single row and no page-level overflow.

### Batch 4 — Asset Details

Long unbroken model and serial values wrap in the identity and information panels. The details and history panels stack according to workspace width. Mobile and tablet keep compact actions, scrollable operational tabs, and four-button pagination on record tables. Fixture-backed Chrome checks covered all eight widths in both themes, long values, all operational tabs, and assignment history pagination. TypeScript, production build, and whitespace checks passed. Progress is **11 of 26**. Work stopped after Asset Details.

### Batch 4 — User Details

Compact actions, scrollable record tabs, and four-button pagination apply on mobile and tablet. Long names, emails, and asset model labels wrap, and the profile panels reflow with the workspace. Chrome fixture checks passed at all eight widths in both themes and covered the record tabs, last-page navigation, and opening the preselected Assign Asset dialog on phone and tablet. TypeScript, production build, and whitespace checks passed. Progress is **12 of 26**. Work stopped after User Details.

### Batch 5 — My Assets

Custody and History use compact filters and actions, scrollable tabs, and First / Previous / Next / Last pagination below 1024 px. The narrow tables prioritize asset identity, status, and receipt. The details drawer wraps long identifiers and keeps additional fields available. Fixture-backed Chrome checks passed for both tabs at all eight widths in both themes, covering last-page navigation and the details drawer. TypeScript, production build, and whitespace checks passed. Progress is **13 of 26**. Work stopped after My Assets.

### Batch 5 — My Requests

Mobile and tablet use compact actions and filters and First / Previous / Next / Last pagination. Narrow tables keep request ID, category, and status visible. The details drawer stacks fields on phones and wraps long reasons and specifications. Chrome fixture checks passed at all eight widths in both themes, covering last-page navigation and the details drawer, with search, reset, and opening the request form checked at phone and tablet widths. TypeScript, production build, and whitespace checks passed. Progress is **14 of 26**. Work stopped after My Requests.

### Batch 5 — My Profile

My Profile uses the workspace title on mobile and tablet, with a compact account summary, scrollable settings tabs, and tighter form spacing and actions. Chrome fixture checks passed for General, Security, and Preferences at all eight widths in both themes, including 560 px tall phones. Checks also covered profile save and discard, password validation and submission, keyboard tab navigation, and theme persistence. TypeScript, production build, and whitespace checks passed. Progress is **15 of 26**. Work stopped after My Profile.

### Batch 6 — Notifications

Mobile and tablet use compact actions and First / Previous / Next / Last pagination. Narrow rows group the title, message, and timestamp, with read status and actions still visible. Chrome fixture checks passed at all eight widths in both themes, with long messages, last-page navigation, and individual and bulk read actions tested. Progress is **16 of 26**. Work stopped after Notifications.

### Shared pagination control

The rows-per-page control now uses the application Select with a fixed 56 px trigger width and a matching menu. The compact trigger is 28 px tall. Chrome verified its dimensions, keyboard opening, and a page-size change on phones and tablets.
