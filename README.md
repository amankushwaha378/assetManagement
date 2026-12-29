# 🏢 Enterprise Asset Management System

> A modern, full-lifecycle Physical & Digital Asset Management platform built with **Bun**, **TypeScript**, **Hono**, **PostgreSQL**, **Drizzle ORM**, **Socket.IO**, **Redis / BullMQ**, and **React**.

Developed as a solo final internship evaluation project.

See the [frontend migration tracker](frontend/README.md#frontend-migration-progress) for completed screens and upcoming review checkpoints.

---

## 📌 Project Overview

Managing physical hardware and software licenses across an enterprise requires strict accountability, multi-step approvals, condition inspections, and auditability. This system manages the complete lifecycle of company assets:

- **Intake & Cataloging:** Categorization, manufacturer-model separation, and asset tagging.
- **Requests & Approvals:** Managers review employee requests in the departments they manage. Admins can approve any request, including their own. Admins and Asset Managers fulfill approved requests.
- **Custody & Receipt:** Asset assignment (from approved requests or direct allocation), employee receipt confirmation, and active custody tracking.
- **Returns & Inspection:** Formal return workflow with physical hardware condition assessments by Asset Managers.
- **Damage & Repairs:** Incident reporting (damage/loss), task assignment to technicians, cost logging, and resolution tracking.
- **Department Transfers:** Move unassigned assets between departments.
- **Software License Management:** Seat tracking and reversible **AES-256-GCM** encryption for product keys with masked previews (`••••-••••-ABCD`).
- **Real-Time & Scheduled Automation:** Live push alerts via **Socket.IO** and background cron workers via **BullMQ + Redis** for warranty expirations and overdue returns.
- **Audit History:** Immutable event logging (`asset_history`) capturing every state transition across the asset lifecycle.

---

## 🛠️ Technology Stack

| Layer                     | Technology                                           | Key Responsibility                                                                  |
| :------------------------ | :--------------------------------------------------- | :---------------------------------------------------------------------------------- |
| **Runtime & Language**    | **Bun + TypeScript (Strict)**                        | High-performance execution, native TS runner, built-in Argon2id password hashing    |
| **Backend Framework**     | **Hono** (via `@hono/node-server`)                   | Modular monolith with sub-routers, native Zod validation, shared HTTP/WS port       |
| **Database**              | **PostgreSQL**                                       | Custom enums, relational integrity, partial unique indexes                          |
| **ORM & Migrations**      | **Drizzle ORM + Drizzle Kit**                        | Type-safe SQL queries, automated migrations, `drizzle-zod` integration              |
| **Authentication & RBAC** | **Native JWT (HTTP-Only Cookie) + Argon2id**         | Cookie-based sessions, route-level role guards, and service-layer access checks     |
| **Real-Time Alerts**      | **Socket.IO**                                        | Bi-directional notification engine with dedicated user and role rooms               |
| **Background Queues**     | **BullMQ + Redis** (Docker)                          | Asynchronous scheduled checks (warranties, overdue returns, license expiries)       |
| **Frontend Framework**    | **React + Vite + TypeScript**                        | Client SPA with instant HMR and clean component boundaries                          |
| **UI Components**         | **Tailwind CSS + shadcn/ui**                         | Enterprise-grade accessible dashboard components                                    |
| **Data Tables**           | **TanStack Table (v8)**                              | Multi-column sorting, status filters, and pagination                                |
| **Forms & State**         | **React Hook Form + Zod + TanStack Query + Zustand** | End-to-end type validation, server cache synchronization, and lightweight UI stores |

---

## 👥 User Roles & Access Control

The platform enforces five roles with multi-role assignment and application-defined data scopes (`ALL`, `TEAM`, `OWN`, `ASSIGNED`):

1. **Admin:** Organization-wide visibility, user management, role assignments, department configuration, and audit logs.
2. **Asset Manager:** Inventory registration, asset assignment, return receipt & condition inspections, maintenance dispatch, and transfers.
3. **Manager:** Approves or rejects asset requests from members of their managed department(s) with descriptive remarks.
4. **Employee:** Submits asset requests, views assigned assets, confirms receipt, initiates returns, and reports damage/loss.
5. **Technician:** Handles repair and maintenance tasks, logs labor/parts costs, and records completion notes.

---

## 📐 Database Highlights & Design Decisions

- **Asset catalog:** A category contains models, and each model can have multiple physical assets. For example, Laptop → Dell Latitude 5450 → AST-001. The manufacturer is stored on the model.
- **Double-Assignment Prevention:** Enforced via a PostgreSQL **Partial Unique Index**:
  ```sql
  CREATE UNIQUE INDEX unique_active_assignment_idx
  ON asset_assignments (asset_id)
  WHERE returned_at IS NULL;
  ```
- **License Key Security:** License product keys are never stored as plain text. The application uses **AES-256-GCM** authenticated encryption with random IVs. Table listings display a masked preview (`••••-••••-9F3A`), and full keys are decrypted only on authorized, audit-logged requests.
- **Custody vs. Return Lifecycle:** `asset_assignments` stores custody status; `asset_returns` captures inspection notes, condition grading, and receiving manager identity.
- **Single-Item Requests:** Avoids partial approval and partial fulfillment edge cases by keeping `asset_requests` 1-to-1 with categories.

---

## 📁 Project Directory Structure

```text
assestManagement/
├── docker-compose.yml              # Redis container configuration
├── PROJECT_CONTEXT.md              # Master architecture blueprint
├── README.md                       # Project documentation
│
├── backend/
│   ├── package.json
│   ├── tsconfig.json
│   ├── drizzle.config.ts
│   ├── .env.example
│   ├── .env
│   │
│   └── src/
│       ├── index.ts                # App entry point (Hono + Socket.IO server)
│       ├── app.ts                  # App configuration, CORS, middlewares, routes
│       │
│       ├── config/
│       │   └── env.ts              # Zod environment variable validation
│       │
│       ├── db/
│       │   ├── index.ts            # Drizzle client instance (postgres.js)
│       │   ├── seed.ts             # Default roles, departments & admin seed
│       │   ├── migrations/         # Drizzle Kit generated SQL migrations
│       │   └── schema/             # Modular PostgreSQL tables & relations
│       │       ├── enums.ts        # 13 PostgreSQL enum types
│       │       ├── org.ts          # departments, users, roles, permissions
│       │       ├── assets.ts       # categories, models, assets
│       │       ├── requests.ts     # asset_requests, approvals
│       │       ├── assignments.ts  # asset_assignments, asset_returns
│       │       ├── maintenance.ts  # damage_reports, maintenance_tasks
│       │       ├── transfers.ts    # asset_transfers
│       │       ├── licenses.ts     # software_licenses, software_assignments
│       │       ├── audit.ts        # asset_history
│       │       ├── notifications.ts# notifications
│       │       └── relations.ts    # Drizzle relational queries mapping
│       │
│       ├── common/
│       │   ├── middlewares/        # auth, rbac, error handling
│       │   ├── services/           # socket, redis
│       │   ├── utils/              # crypto (AES-256), response formats
│       │   └── types/              # AuthUser, DataScope, JwtPayload
│       │
│       ├── modules/                # Feature-First Vertical Slices
│       │   ├── auth/               # Login, logout, current user profile
│       │   ├── users/              # User management & department assignment
│       │   ├── assets/             # Physical asset catalog & inventory CRUD
│       │   ├── requests/           # Asset request submission & queues
│       │   ├── approvals/          # Manager review, remarks, approvals
│       │   ├── assignments/        # Custody handoff & receipt confirmation
│       │   ├── returns/            # Return inspection & condition routing
│       │   ├── damage/             # Damage/loss reports & review
│       │   ├── maintenance/        # Repair tasks & cost tracking
│       │   ├── transfers/          # Department inventory transfers
│       │   ├── licenses/           # License management & encrypted key reveal
│       │   ├── notifications/      # Notification querying & socket push
│       │   ├── audit/              # Asset history audit timeline
│       │   └── dashboard/          # Metric summaries & inventory stats
│       │
│       └── jobs/                   # BullMQ Workers (Warranties, Overdue Returns)
│
└── frontend/                       # React + Vite + Tailwind + shadcn/ui SPA (Upcoming)
```

---

## 🚀 Getting Started

### Prerequisites

- **Bun** (v1.1+ or v1.4+) installed: `powershell -c "irm bun.sh/install.ps1 | iex"`
- **PostgreSQL** running locally
- **Docker Desktop** (for Redis)

---

### Step 1: Start Redis (Docker)

Production uses Redis for shared API rate limits, including when `ENABLE_BACKGROUND_JOBS=false`. For local development without Redis, set `ENABLE_BACKGROUND_JOBS=false` and skip this step. Local rate limits use in-memory counters.

In the project root:

```bash
docker compose up -d
```

Verify Redis is running:

```bash
docker ps
```

---

### Step 2: Configure Environment Variables

Navigate to `backend/` and verify your `.env` file matches your local PostgreSQL credentials:

```env
# Server
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# PostgreSQL
DATABASE_URL=postgres://postgres:your_password@localhost:5432/asset_management

# Redis
ENABLE_BACKGROUND_JOBS=true
REDIS_HOST=localhost
REDIS_PORT=6379

# Auth & Security
JWT_SECRET=super-secret-jwt-key-change-in-production-min-32-chars
LICENSE_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
```

#### API rate limits

The API uses `@joint-ops/hitlimit-bun`. Each HTTP method and registered route has its own request budget. Path parameters and query strings share that route's budget. Limits return `429 Too Many Requests` with `Retry-After` in seconds. In production, rate-limited routes return `503 Service Unavailable` with `Retry-After` while Redis is unavailable.

| Route or operation                              | Budget                                                                 |
| ----------------------------------------------- | ---------------------------------------------------------------------- |
| Sign in                                         | 20 requests per IP and 5 per email address in 5 minutes                |
| Change password                                 | 20 requests per IP in 5 minutes and 5 per signed-in user in 15 minutes |
| Session lookup and sign out                     | 120 requests per IP per minute for each route                          |
| Demo account list                               | 20 requests per IP per minute, where enabled                           |
| Public receipt open and sign                    | 30 opens and 10 signatures per IP per minute                           |
| Admin password reset and receipt policy publish | 5 requests per user in 15 minutes for each route                       |
| Role changes and license key reveal             | 10 requests per user in 5 minutes for each route                       |
| User creation and in-app receipt signing        | 10 requests per user per minute for each route                         |
| Admin user updates and named reports            | 15 requests per user per minute for each route                         |
| Report overview and analytics                   | 30 requests per user per minute for each route                         |
| Other protected routes                          | 120 reads or 30 writes per user per minute for each route              |

Protected routes also share a pre-authentication ceiling of 1,200 requests per IP per minute. The API uses the socket peer address by default. Behind a reverse proxy, set `RATE_LIMIT_TRUSTED_PROXIES` to the comma-separated IPs of the proxies that connect directly to the API. Each listed proxy must overwrite `X-Forwarded-For` with the client IP or append the client IP as the final entry.

---

### Step 3: Run Database Migrations & Seed Data

Inside `backend/`:

```bash
# Apply pending schema migrations to PostgreSQL
bun run db:migrate

# Seed default roles, initial departments, and default administrator
bun run db:seed
```

When upgrading an existing database for department-only transfers, stop the old backend before applying migration `0016_remove_locations`, then start the updated backend. The migration drops location records and location IDs. Existing asset and transfer rows keep their department IDs.

Migration `0015_flatten_asset_categories` makes categories standalone while preserving their IDs and links to models and requests. When names collide after trimming and case folding, the lowest-ID category keeps its name and the others receive an ID-based suffix.

For local application testing, `bun run db:seed:demo` creates demo workflows and tops up every model to at least 10 available assets. If you already have a catalog, run `bun run db:seed:stock` to top up inventory only. Rerun it after assignments or transfers consume stock. It adds `TEST-STOCK-` assets for shortages and preserves existing records.

The demo seed also creates five sign-in accounts. To add just those accounts, run `bun run db:seed:demo-accounts` from `backend` after the base seed. The local Vite sign-in page lets you choose a role and fills in its credentials.

### Equipment receipt signing

New assignments create a receipt and notify the employee in the app. Employees review and sign from **My Assets**. Older assignments without a receipt use **Confirm Receipt**. Previously issued signing links can still be used under their original expiry and validity rules.

---

### Step 4: Start the Backend Server

```bash
bun run dev
```

The server will start on:

```text
🚀 Asset Management API running on http://localhost:5000
⚡ Socket.IO initialized
```

---

## 🧪 Testing the API

### 1. Healthcheck (Public)

```bash
curl http://localhost:5000/api/health
```

### 2. Login as Default Admin

```bash
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@assetmgmt.com", "password":"Admin@123456"}' \
  -c cookies.txt
```

### 3. Access Protected Profile

```bash
curl http://localhost:5000/api/v1/auth/me -b cookies.txt
```

---

## 🔑 Default Seed Credentials

| Role            | Email                 | Password       |
| :-------------- | :-------------------- | :------------- |
| **Super Admin** | `admin@assetmgmt.com` | `Admin@123456` |

---

## 📋 Evaluation Checklist & Technical Highlights

When presenting this project for technical evaluation, emphasize:

- [x] **Modular Monolith Architecture:** Vertical domain slices rather than horizontal controller/service soup.
- [x] **Zero-Race Double-Assignment Protection:** PostgreSQL partial unique index guaranteeing an asset cannot be concurrently assigned.
- [x] **Cryptographic Software Key Protection:** Reversible AES-256-GCM authenticated encryption for sensitive license keys with masked display and audit logging.
- [x] **Strict Type Safety:** End-to-end typing from PostgreSQL $\rightarrow$ Drizzle ORM $\rightarrow$ Zod $\rightarrow$ Hono API routes.
- [x] **Unified HTTP & WebSockets:** Hono API and Socket.IO running on the exact same port to prevent CORS and port-binding friction.
- [x] **Secure Authentication Pipeline:** Argon2id password hashing + HTTP-Only, `SameSite=Lax` JWT cookies immune to client-side XSS theft.
- [x] **Hierarchical Data Scope:** Dynamic RBAC middleware resolving `ALL` > `TEAM` > `ASSIGNED` > `OWN` query filtering.

---

## 📄 License

This project is developed for final internship evaluation. All rights reserved.
