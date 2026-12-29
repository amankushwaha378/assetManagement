# AssetFlow frontend migration handoff

## Resume here

**12 of 27 checkpoints are implemented. The next checkpoint is Returns & Inspections.** Use the [frontend README](README.md#frontend-migration-progress) for the full order and current status. Migrate one screen, verify it, update the tracker, and stop for review before starting the next screen.

Paste this into the next conversation in the same repository:

> Read `frontend/MIGRATION_HANDOFF.md` and the migration tracker in `frontend/README.md`. Continue with checkpoint 13, Returns & Inspections, and stop for review when it is ready. Preserve the current workflow and any existing worktree changes.

## Completed work

- Admin screens are implemented through Asset Use Policy. [Departments](src/features/admin/departments/page.tsx) is the structural reference.
- Inventory list opens from [`inventory/page.tsx`](src/features/inventory/page.tsx). Asset Details has its own [page and components](src/features/inventory/asset-details/page.tsx). The router lazy-loads both directly. Keep the existing `form-dialog.tsx` for actions on existing assets and `register-asset/dialog.tsx` for creating assets. The user approved keeping both names.
- All Requests, Approvals Queue, and My Requests are implemented. The combined Requests entry is [`requests/page.tsx`](src/features/requests/page.tsx). The old `pages/` folder and `index.ts` were removed. `all-requests/components/fulfillment.tsx` belongs to All Requests. The review drawer, approval display, and cancellation dialog still have active consumers across screens.
- Assignments now opens from [`assignments/page.tsx`](src/features/assignments/page.tsx). Its components separate the toolbar, table, columns, row menu, and detail sheet. The screen uses the centralized assignment hooks. Typecheck and production build passed. Interactive browser verification remains open.
- The implemented checkpoints passed typecheck and production build. The final Requests path cleanup passed typecheck and a stale-import check. Mock checks covered selected workflows. Browser verification remains partial.

## Migration conventions

- Put the main screen in `page.tsx` at the feature root. Give a distinct secondary route its own folder and `page.tsx`. Prefer explicit route imports where practical. Keep any existing barrel until its consumers are accounted for.
- Use short, lowercase kebab-case component names. Keep column definitions in `columns.tsx`, table rendering in `table.tsx`, filters and actions in `toolbar.tsx`, and forms or sheets in their own files where the screen needs them.
- Use local React state for selections, dialogs, and filters. Reuse existing centralized hooks, services, and UI primitives. Keep page-specific logic explicit and avoid introducing generic record wrappers or new custom hooks for this refactor.
- Preserve route URLs, authorization, query keys, pagination behavior, exports, linked views, and backend contracts. The Inventory and Users lists use server-side pagination. Confirm each remaining screen’s behavior before changing it.
- On Assignments and similar workflow tables, retain row hover and keep the row body inert. The record ID opens the detail sheet. The three-dot menu opens action dialogs. Keep available actions in the sheet footer, preserve keyboard focus restoration, and opt the ID button out of any full-row CSS click target.
- Delete obsolete files once their consumers are gone. Keep shared helpers still used by pending screens, including `use-row-details`, `use-record-mutation`, and the workflow and record wrappers, until those consumers have migrated.

## Next checkpoint: Returns & Inspections

Start from [ReturnsPage.tsx](src/features/returns/pages/ReturnsPage.tsx) and use [Assignments](src/features/assignments/page.tsx) as the structural reference. Reuse the centralized return hooks and service.

- Preserve the `/returns` route, including `?return=<id>` links from the Assignments detail sheet. Check the current filters, pagination, export, and permissions.
- Keep the row body inert and the record ID as the sheet trigger. Preserve the current return-step actions, confirmation boundaries, and focus restoration.
- Check callers of `AssignmentReturnAction` and other shared return components before moving or removing files.
- Run `bun run typecheck` and `bun run build` from `frontend/`. Log mock and browser checks separately, update the tracker, and stop for review.

The worktree already contains unrelated or prior migration edits. Inspect `git status` before changing files and preserve existing work. The two recorded Departments follow-ups are description clearing and the create/update response types. They are separate from Returns & Inspections.
