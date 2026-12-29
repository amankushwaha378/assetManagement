# AssetFlow frontend

## Frontend migration progress

For the next conversation, start with the [migration handoff](MIGRATION_HANDOFF.md).

**12 of 27 checkpoints implemented**, including the Departments reference screen. Returns & Inspections is next. Each screen is a separate review checkpoint. `Done` means the implementation is ready for review. Browser verification is tracked separately.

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
| 13 | Returns & Inspections | Pending |
| 14 | Maintenance → Tasks | Pending |
| 15 | Maintenance → Damage & Loss | Pending |
| 16 | Transfers | Pending |
| 17 | Software Licenses | Pending |
| 18 | My Assets | Pending |
| 19 | Audit Logs | Pending |
| 20 | Reports | Pending |
| 21 | Dashboard | Pending |
| 22 | Notifications | Pending |
| 23 | My Profile | Pending |
| 24 | Sign Receipt | Pending |
| 25 | Login | Pending |
| 26 | Change Password | Pending |
| 27 | Shared cleanup | Pending |

The completed checkpoints passed typecheck and production build. Asset List passed mocked checks for pagination, full export, asset links, and action validation. Asset Details passed mocked checks for navigation, lifecycle sections, action visibility, and form validation. All Requests and Approvals Queue passed mocked checks for status filtering, ID-only detail triggers, review permissions, and list paging. My Requests passed mocked checks for ID-only detail triggers, owner-only cancellation, approver data, and create/cancel API calls. Assignments passed typecheck and production build. Interactive browser verification for Assignments remains open. Live browser verification is partial across the migration and remains open for Inventory and Requests. Departments still has two recorded follow-ups covering description clearing and create/update response types. Update this table after each checkpoint and record any verification gaps before moving on.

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
