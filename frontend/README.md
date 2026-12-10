# AssetFlow frontend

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

See [FRONTEND_STATE.md](../FRONTEND_STATE.md) for the Stitch references, screen checklist, verification results, and backend dependencies.
