const categoryInputProperties = {
  name: { type: "string", minLength: 2, maxLength: 255, example: "Laptop" },
  description: { type: "string", maxLength: 500 },
};

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "Enterprise Asset Management API",
    version: "1.0.0",
    description:
      "Production-grade RESTful API for Enterprise Asset Lifecycle Management. Built with Bun, Hono, Drizzle ORM, PostgreSQL, Socket.IO, and BullMQ.",
    contact: {
      name: "Engineering Team",
    },
  },
  servers: [
    {
      url: "http://localhost:5000",
      description: "Local Development Server",
    },
  ],
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        bearerFormat: "JWT",
        description: "JWT sent in the Authorization header",
      },
      cookieAuth: {
        type: "apiKey",
        in: "cookie",
        name: "auth_token",
        description: "HTTP-only session cookie set by login",
      },
    },
  },
  security: [
    {
      cookieAuth: [],
    },
    {
      bearerAuth: [],
    },
  ],
  tags: [
    { name: "Health & System", description: "System health and status probes" },
    {
      name: "Authentication",
      description: "User login, logout, and profile session",
    },
    { name: "Departments", description: "Organizational department units" },
    {
      name: "Roles & Permissions",
      description: "RBAC roles and access scopes",
    },
    {
      name: "Users",
      description: "User accounts, activation, and role assignments",
    },
    {
      name: "Locations",
      description: "Physical facilities, branches, and warehouses",
    },
    {
      name: "Categories",
      description: "Flat asset categories used by models and asset requests",
    },
    {
      name: "Asset Models",
      description: "Hardware models, specs, and manufacturers",
    },
    {
      name: "Physical Assets",
      description: "Hardware inventory items, tags, costs, and statuses",
    },
    {
      name: "Requests & Approvals",
      description: "Asset provisioning requests and approvals workflow",
    },
    {
      name: "Assignments",
      description: "Asset custody tracking and receipt confirmation",
    },
    {
      name: "Returns",
      description: "Asset returns check-in and condition inspection",
    },
    {
      name: "Damage & Loss",
      description: "Damage incident reporting and manager review",
    },
    {
      name: "Maintenance",
      description: "Repair tasks, costs, and technician work orders",
    },
    {
      name: "Transfers",
      description: "Inventory movements between departments",
    },
    {
      name: "Software Licenses",
      description: "Software seats, AES-256-GCM keys, and allocation",
    },
    {
      name: "Notifications",
      description: "In-app alerts, unread counts, and read status",
    },
    {
      name: "Dashboard & Analytics",
      description: "Inventory metrics, queues, and department allocations",
    },
    {
      name: "Audit Trail",
      description: "Immutable asset lifecycle event log and history",
    },
  ],
  paths: {
    "/api/health": {
      get: {
        tags: ["Health & System"],
        summary: "Health Check",
        description: "Returns API service status, uptime, and timestamp",
        security: [],
        responses: {
          200: { description: "Service is healthy" },
        },
      },
    },
    "/api/v1/auth/login": {
      post: {
        tags: ["Authentication"],
        summary: "User Login",
        description:
          "Returns the user profile and sets the auth_token session cookie. Sessions with mustChangePassword set can only verify the current user, change the password, or sign out.",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["email", "password"],
                properties: {
                  email: { type: "string", format: "email" },
                  password: { type: "string", format: "password" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Login successful" },
          401: { description: "Invalid credentials" },
        },
      },
    },
    "/api/v1/auth/me": {
      get: {
        tags: ["Authentication"],
        summary: "Get Current Profile",
        description:
          "Returns current user details, roles, permissions, and the mustChangePassword flag.",
        responses: {
          200: { description: "User session details" },
          401: { description: "Unauthorized" },
        },
      },
    },
    "/api/v1/auth/logout": {
      post: {
        tags: ["Authentication"],
        summary: "User Logout",
        description: "Clears session authentication cookies",
        responses: {
          200: { description: "Successfully logged out" },
        },
      },
    },
    "/api/v1/auth/change-password": {
      post: {
        tags: ["Authentication"],
        summary: "Change the Current User’s Password",
        description:
          "Verifies the current password, rotates previous sessions, and issues a fresh HTTP-only authentication cookie.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["currentPassword", "newPassword"],
                properties: {
                  currentPassword: { type: "string", format: "password" },
                  newPassword: {
                    type: "string",
                    format: "password",
                    minLength: 6,
                  },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Password updated and authentication refreshed" },
          400: {
            description: "Incorrect current password or invalid new password",
          },
          401: { description: "Unauthorized or superseded session" },
        },
      },
    },
    "/api/v1/departments": {
      get: {
        tags: ["Departments"],
        summary: "List Departments",
        responses: { 200: { description: "List of departments" } },
      },
      post: {
        tags: ["Departments"],
        summary: "Create Department",
        responses: {
          201: { description: "Department created" },
          409: { description: "Department name already exists" },
        },
      },
    },
    "/api/v1/departments/{id}": {
      delete: {
        tags: ["Departments"],
        summary: "Remove an Unused Department",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Department removed" },
          403: { description: "Administrator role required" },
          404: { description: "Department not found" },
          409: {
            description: "Department has users, assets, or transfer records",
          },
        },
      },
    },
    "/api/v1/roles/policy": {
      get: {
        tags: ["Users & Organization"],
        summary: "Read Role Permissions",
        description:
          "Administrators can inspect the capabilities and data scopes defined by the application for each role.",
        responses: {
          200: { description: "Role capabilities and data scopes" },
          403: { description: "Administrator role required" },
        },
      },
    },
    "/api/v1/roles": {
      get: {
        tags: ["Roles & Permissions"],
        summary: "List System Roles",
        responses: { 200: { description: "List of roles" } },
      },
    },
    "/api/v1/users": {
      get: {
        tags: ["Users"],
        summary: "List Users",
        parameters: [
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: ["newest", "oldest", "name_asc", "name_desc"],
            },
          },
          {
            name: "roleName",
            in: "query",
            schema: { type: "string" },
            description: "Exact role name, for example MANAGER",
          },
        ],
        responses: { 200: { description: "Paginated users" } },
      },
      post: {
        tags: ["Users"],
        summary: "Create User",
        description:
          "Creates a user whose supplied temporary password must be changed at first sign-in. Only Admins can create Admin accounts.",
        responses: { 201: { description: "User created" } },
      },
    },
    "/api/v1/users/{id}": {
      get: {
        tags: ["Users"],
        summary: "Get User Details",
        description:
          "Administrators and asset managers can read any profile. Managers can read their own profile and users in their team.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "User profile and related records" },
          403: { description: "Role cannot view user details" },
          404: { description: "User not found in the caller's scope" },
        },
      },
    },
    "/api/v1/users/{id}/roles": {
      put: {
        tags: ["Users"],
        summary: "Update User Roles",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Roles updated" } },
      },
    },
    "/api/v1/users/{id}/reset-password": {
      post: {
        tags: ["Users"],
        summary: "Reset a User’s Password",
        description:
          "Admin only. Revokes existing sessions and returns a generated temporary password in this response. The user must change it at next sign-in.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: {
            description:
              "Temporary password returned as data.temporaryPassword",
          },
          401: { description: "Unauthorized" },
          403: { description: "Admin role and unrestricted session required" },
          404: { description: "User not found" },
        },
      },
    },
    "/api/v1/locations": {
      get: {
        tags: ["Locations"],
        summary: "List Physical Locations",
        responses: { 200: { description: "List of locations" } },
      },
    },
    "/api/v1/categories": {
      get: {
        tags: ["Categories"],
        summary: "List Asset Categories",
        responses: {
          200: {
            description: "List of standalone categories with model counts",
          },
        },
      },
      post: {
        tags: ["Categories"],
        summary: "Create Asset Category",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name"],
                properties: categoryInputProperties,
              },
            },
          },
        },
        responses: {
          201: { description: "Category created" },
          409: {
            description: "Category name already exists (case-insensitive)",
          },
        },
      },
    },
    "/api/v1/categories/{id}": {
      parameters: [
        { name: "id", in: "path", required: true, schema: { type: "integer" } },
      ],
      get: {
        tags: ["Categories"],
        summary: "Get an Asset Category",
        responses: {
          200: { description: "Category and its models" },
          404: { description: "Category not found" },
        },
      },
      put: {
        tags: ["Categories"],
        summary: "Update an Asset Category",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: { type: "object", properties: categoryInputProperties },
            },
          },
        },
        responses: {
          200: { description: "Category updated" },
          404: { description: "Category not found" },
          409: {
            description: "Category name already exists (case-insensitive)",
          },
        },
      },
      delete: {
        tags: ["Categories"],
        summary: "Delete an Unused Asset Category",
        responses: {
          200: { description: "Category deleted" },
          403: { description: "Admin or Asset Manager role required" },
          404: { description: "Category not found" },
          409: {
            description:
              "Category is referenced by asset models or asset requests",
          },
        },
      },
    },
    "/api/v1/models": {
      get: {
        tags: ["Asset Models"],
        summary: "List Asset Models",
        responses: { 200: { description: "List of models" } },
      },
      post: {
        tags: ["Asset Models"],
        summary: "Create Asset Model",
        responses: {
          201: { description: "Model created" },
          409: {
            description:
              "Manufacturer and model already exist in this category",
          },
        },
      },
    },
    "/api/v1/models/{id}": {
      delete: {
        tags: ["Asset Models"],
        summary: "Delete an Unused Asset Model",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Model deleted" },
          403: { description: "Admin or Asset Manager role required" },
          404: { description: "Model not found" },
          409: { description: "Model has registered assets or asset requests" },
        },
      },
    },
    "/api/v1/assets": {
      get: {
        tags: ["Physical Assets"],
        summary: "List Physical Assets",
        description:
          "Paginated assets with status, condition, location, category, model, department, and warranty filters. Search matches tag, serial, manufacturer, model, or current custodian.",
        parameters: [
          { name: "search", in: "query", schema: { type: "string" } },
          {
            name: "warranty",
            in: "query",
            schema: {
              type: "string",
              enum: ["ACTIVE", "EXPIRING_SOON", "EXPIRED", "NONE"],
            },
          },
          {
            name: "sort",
            in: "query",
            schema: {
              type: "string",
              enum: [
                "oldest",
                "tag_asc",
                "tag_desc",
                "model_asc",
                "model_desc",
                "warranty_asc",
                "warranty_desc",
                "status_asc",
                "status_desc",
              ],
            },
          },
        ],
        responses: { 200: { description: "List of assets" } },
      },
      post: {
        tags: ["Physical Assets"],
        summary: "Create Physical Asset",
        description:
          "Register an available or under-repair asset at Main Site. Status defaults to AVAILABLE.",
        responses: { 201: { description: "Asset created" } },
      },
    },
    "/api/v1/assets/{id}": {
      get: {
        tags: ["Physical Assets"],
        summary: "Get Asset Details",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Asset details" },
          404: { description: "Asset not found" },
        },
      },
      put: {
        tags: ["Physical Assets"],
        summary: "Update Asset Details",
        description:
          "Retirement requires closed custody. Optional retirementNotes are stored in the retirement audit event.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Asset updated" } },
      },
    },
    "/api/v1/requests": {
      get: {
        tags: ["Requests & Approvals"],
        summary: "List Asset Requests",
        responses: { 200: { description: "List of requests" } },
      },
      post: {
        tags: ["Requests & Approvals"],
        summary: "Submit Asset Request",
        responses: {
          201: { description: "Request created" },
          409: {
            description:
              "The requester already has a pending or approved request for this category and model",
          },
        },
      },
    },
    "/api/v1/requests/{id}/review": {
      post: {
        tags: ["Requests & Approvals"],
        summary: "Review Asset Request (Approve / Reject)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Review decision recorded" } },
      },
    },
    "/api/v1/requests/{id}/cancel": {
      post: {
        tags: ["Requests & Approvals"],
        summary: "Cancel Asset Request",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["reason"],
                properties: {
                  reason: { type: "string", minLength: 1, maxLength: 1000 },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Request cancelled" },
          400: {
            description:
              "Invalid cancellation reason or request is no longer pending",
          },
        },
      },
    },
    "/api/v1/admin/receipt-policy/versions": {
      get: {
        tags: ["Assignments"],
        summary: "List published asset use policy versions (admin)",
        responses: {
          200: {
            description: "Version numbers and publication dates, newest first",
          },
          403: { description: "Administrator access required" },
        },
      },
    },
    "/api/v1/admin/receipt-policy/versions/{id}": {
      get: {
        tags: ["Assignments"],
        summary: "Read a published asset use policy version (admin)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer", minimum: 1 },
          },
        ],
        responses: {
          200: { description: "Published policy text and publication details" },
          400: { description: "Invalid policy version number" },
          403: { description: "Administrator access required" },
          404: { description: "Policy version not found" },
        },
      },
    },
    "/api/v1/admin/receipt-policy": {
      get: {
        tags: ["Assignments"],
        summary: "Get the current asset use policy (admin)",
        responses: {
          200: {
            description:
              "Current policy version, text, and publication details",
          },
          403: { description: "Administrator access required" },
        },
      },
      put: {
        tags: ["Assignments"],
        summary: "Publish a new asset use policy version (admin)",
        description:
          "New receipts use the published version. Existing receipts retain the policy that was issued with them.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["expectedVersion", "policyText"],
                properties: {
                  expectedVersion: {
                    type: "integer",
                    minimum: 1,
                    maximum: 2147483647,
                  },
                  policyText: {
                    type: "string",
                    minLength: 1,
                    maxLength: 20000,
                  },
                },
              },
            },
          },
        },
        responses: {
          200: {
            description: "Current policy version and publication details",
          },
          400: { description: "Invalid policy text or version" },
          403: { description: "Administrator access required" },
          409: {
            description:
              "The current version changed since editing began or has reached its limit",
          },
        },
      },
    },
    "/api/v1/assignments": {
      get: {
        tags: ["Assignments"],
        summary: "List Asset Custody Assignments",
        responses: { 200: { description: "List of assignments" } },
      },
      post: {
        tags: ["Assignments"],
        summary: "Assign Asset Custody (Direct or Request)",
        description: "The asset must be available with no pending transfer.",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["assetId", "assignedTo"],
                properties: {
                  assetId: { type: "integer", minimum: 1 },
                  assignedTo: { type: "integer", minimum: 1 },
                  requestId: { type: "integer", minimum: 1, nullable: true },
                  assignmentReason: {
                    type: "string",
                    maxLength: 500,
                    description: "Required for direct assignments",
                  },
                  expectedReturnDate: { type: "string", format: "date" },
                },
              },
            },
          },
        },
        responses: {
          201: {
            description: "Asset assigned and receipt available in My Assets",
          },
          409: {
            description:
              "Asset is no longer available or has a pending transfer",
          },
        },
      },
    },
    "/api/v1/assignments/{id}": {
      get: {
        tags: ["Assignments"],
        summary: "Get Assignment Details",
        description:
          "For the current custodian, custodyIncident contains the open incident or the latest incident filed during this assignment, including report details, review remarks, and linked repair tasks with progress and remarks.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Assignment details" },
          403: { description: "Access to this assignment is denied" },
          404: { description: "Assignment not found" },
        },
      },
    },
    "/api/v1/assignments/{id}/confirm-receipt": {
      post: {
        tags: ["Assignments"],
        summary: "Confirm a Legacy Asset Receipt",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Receipt confirmed" },
          409: { description: "A signature is required" },
        },
      },
    },
    "/api/v1/assignments/{id}/receipt": {
      get: {
        tags: ["Assignments"],
        summary: "Open the Receipt as the Assigned Employee",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Item and policy to sign" },
          404: { description: "Receipt unavailable" },
        },
      },
    },
    "/api/v1/assignments/{id}/receipt/sign": {
      post: {
        tags: ["Assignments"],
        summary: "Sign the Receipt as the Assigned Employee",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["name", "accepted", "revision"],
                properties: {
                  name: { type: "string" },
                  accepted: { type: "boolean", enum: [true] },
                  revision: { type: "string" },
                },
              },
            },
          },
        },
        responses: { 200: { description: "Signed and receipt confirmed" } },
      },
    },
    "/api/v1/assignment-receipts/open": {
      post: {
        tags: ["Assignments"],
        summary: "Open a Receipt with a Previously Issued Token",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["token"],
                properties: { token: { type: "string" } },
              },
            },
          },
        },
        responses: {
          200: { description: "Item and policy to sign" },
          404: { description: "Link unavailable" },
        },
      },
    },
    "/api/v1/assignment-receipts/sign": {
      post: {
        tags: ["Assignments"],
        summary: "Sign a Receipt with a Previously Issued Token",
        security: [],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              schema: {
                type: "object",
                required: ["token", "name", "accepted", "revision"],
                properties: {
                  token: { type: "string" },
                  name: { type: "string" },
                  accepted: { type: "boolean", enum: [true] },
                  revision: { type: "string" },
                },
              },
            },
          },
        },
        responses: {
          200: { description: "Signed and receipt confirmed" },
          404: { description: "Link unavailable" },
        },
      },
    },
    "/api/v1/returns": {
      get: {
        tags: ["Returns"],
        summary: "List Asset Returns",
        responses: { 200: { description: "List of returns" } },
      },
      post: {
        tags: ["Returns"],
        summary: "Initiate Asset Return",
        responses: { 201: { description: "Return initiated" } },
      },
    },
    "/api/v1/returns/{id}/inspect": {
      post: {
        tags: ["Returns"],
        summary: "Inspect Returned Asset Condition",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Inspection complete and asset status routed" },
        },
      },
    },
    "/api/v1/damage-reports": {
      get: {
        tags: ["Damage & Loss"],
        summary: "List Damage and Loss Reports",
        responses: { 200: { description: "List of damage reports" } },
      },
      post: {
        tags: ["Damage & Loss"],
        summary: "Submit Damage / Loss Incident",
        description:
          "Holders need an active assignment with confirmed receipt. Admins and Asset Managers can report inventory incidents. Damage reports accept a maintenanceType of CORRECTIVE (default) or PREVENTIVE.",
        responses: {
          201: { description: "Report submitted" },
          403: {
            description:
              "Caller does not hold the asset or have inventory operator access",
          },
          409: {
            description:
              "Receipt is unconfirmed or the asset already has an open incident",
          },
        },
      },
    },
    "/api/v1/damage-reports/{id}/review": {
      post: {
        tags: ["Damage & Loss"],
        summary: "Review Damage Incident (Approve & Schedule Maintenance)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Damage report reviewed" } },
      },
    },
    "/api/v1/maintenance-tasks": {
      get: {
        tags: ["Maintenance"],
        summary: "List Maintenance Tasks",
        responses: { 200: { description: "List of maintenance tasks" } },
      },
      post: {
        tags: ["Maintenance"],
        summary: "Create Maintenance Task",
        responses: { 201: { description: "Task created" } },
      },
    },
    "/api/v1/maintenance-tasks/{id}": {
      patch: {
        tags: ["Maintenance"],
        summary: "Update Maintenance Task",
        description:
          "Admins can execute any task. Technicians can execute tasks assigned to them. Asset Managers can assign and reassign tasks.",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Task updated" },
          403: { description: "Forbidden for this action or task assignment" },
        },
      },
    },
    "/api/v1/transfers": {
      get: {
        tags: ["Transfers"],
        summary: "List Asset Transfers",
        responses: { 200: { description: "List of transfers" } },
      },
      post: {
        tags: ["Transfers"],
        summary: "Initiate Department Transfer",
        responses: { 201: { description: "Transfer initiated" } },
      },
    },
    "/api/v1/transfers/{id}/complete": {
      post: {
        tags: ["Transfers"],
        summary: "Complete Asset Transfer Check-In",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Transfer completed" } },
      },
    },
    "/api/v1/transfers/{id}/cancel": {
      post: {
        tags: ["Transfers"],
        summary: "Cancel Asset Transfer",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Transfer cancelled" } },
      },
    },
    "/api/v1/licenses": {
      get: {
        tags: ["Software Licenses"],
        summary: "List Software Licenses (Masked Keys)",
        responses: { 200: { description: "List of licenses" } },
      },
      post: {
        tags: ["Software Licenses"],
        summary: "Create Encrypted Software License",
        responses: { 201: { description: "License created" } },
      },
    },
    "/api/v1/licenses/my-licenses": {
      get: {
        tags: ["Software Licenses"],
        summary: "Get My Assigned Software Licenses",
        responses: {
          200: { description: "List of employee assigned licenses" },
        },
      },
    },
    "/api/v1/licenses/{id}/reveal-key": {
      post: {
        tags: ["Software Licenses"],
        summary: "Authorized Plaintext License Key Reveal",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Plaintext license key" } },
      },
    },
    "/api/v1/licenses/{id}/assign": {
      post: {
        tags: ["Software Licenses"],
        summary: "Assign License Seat to Employee",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 201: { description: "Seat assigned" } },
      },
    },
    "/api/v1/licenses/assignments/{id}/revoke": {
      post: {
        tags: ["Software Licenses"],
        summary: "Revoke Employee License Seat",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: {
          200: { description: "Seat revoked and returned to pool" },
        },
      },
    },
    "/api/v1/notifications": {
      get: {
        tags: ["Notifications"],
        summary: "List Current User Notifications",
        parameters: [
          {
            name: "sort",
            in: "query",
            schema: { type: "string", enum: ["newest", "oldest"] },
          },
          {
            name: "page",
            in: "query",
            schema: { type: "integer", default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 20 },
          },
          { name: "isRead", in: "query", schema: { type: "boolean" } },
        ],
        responses: { 200: { description: "Paginated notifications" } },
      },
    },
    "/api/v1/notifications/unread-count": {
      get: {
        tags: ["Notifications"],
        summary: "Get Unread Notification Count",
        responses: { 200: { description: "Unread count" } },
      },
    },
    "/api/v1/notifications/{id}/read": {
      patch: {
        tags: ["Notifications"],
        summary: "Mark Single Notification As Read",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
        ],
        responses: { 200: { description: "Notification marked as read" } },
      },
    },
    "/api/v1/notifications/read-all": {
      patch: {
        tags: ["Notifications"],
        summary: "Mark All Notifications As Read",
        responses: { 200: { description: "All notifications marked as read" } },
      },
    },
    "/api/v1/dashboard/metrics": {
      get: {
        tags: ["Dashboard & Analytics"],
        summary: "Get Inventory Valuation and Breakdown Metrics",
        responses: { 200: { description: "Metrics summary" } },
      },
    },
    "/api/v1/dashboard/department-allocation": {
      get: {
        tags: ["Dashboard & Analytics"],
        summary: "Get Department Asset Allocations",
        responses: { 200: { description: "Department allocations" } },
      },
    },
    "/api/v1/dashboard/workflow-queues": {
      get: {
        tags: ["Dashboard & Analytics"],
        summary: "Get Needs Attention Counters",
        responses: { 200: { description: "Pending action counts" } },
      },
    },
    "/api/v1/dashboard/recent-activity": {
      get: {
        tags: ["Dashboard & Analytics"],
        summary: "Get Recent Audit Activity Feed",
        parameters: [
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 10 },
          },
        ],
        responses: { 200: { description: "Recent activity list" } },
      },
    },
    "/api/v1/reports/{report}": {
      get: {
        tags: ["Dashboard & Analytics"],
        summary: "Get a Filtered Operational Report",
        description:
          "Available to administrators and asset managers. Date filters use registration, assignment, task creation, or purchase date depending on the report.",
        parameters: [
          {
            name: "report",
            in: "path",
            required: true,
            schema: {
              type: "string",
              enum: [
                "inventory",
                "assignments",
                "maintenance",
                "departments",
                "warranty",
              ],
            },
          },
          {
            name: "departmentId",
            in: "query",
            schema: { type: "integer", minimum: 1 },
          },
          {
            name: "locationId",
            in: "query",
            schema: { type: "integer", minimum: 1 },
          },
          {
            name: "period",
            in: "query",
            schema: { type: "string", enum: ["quarter", "30d", "90d"] },
          },
          {
            name: "page",
            in: "query",
            schema: { type: "integer", minimum: 1, default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", minimum: 1, maximum: 500, default: 12 },
          },
        ],
        responses: {
          200: { description: "Report records with pagination metadata" },
          403: { description: "Operator role required" },
        },
      },
    },
    "/api/v1/audit/assets/{id}": {
      get: {
        tags: ["Audit Trail"],
        summary: "Get Asset Lifecycle Timeline",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "integer" },
          },
          {
            name: "page",
            in: "query",
            schema: { type: "integer", default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 20 },
          },
        ],
        responses: {
          200: { description: "Asset audit events" },
          404: { description: "Asset not found" },
        },
      },
    },
    "/api/v1/audit/events": {
      get: {
        tags: ["Audit Trail"],
        summary: "Query Global Audit Log",
        parameters: [
          {
            name: "sort",
            in: "query",
            schema: { type: "string", enum: ["newest", "oldest"] },
          },
          {
            name: "page",
            in: "query",
            schema: { type: "integer", default: 1 },
          },
          {
            name: "limit",
            in: "query",
            schema: { type: "integer", default: 20 },
          },
          { name: "assetId", in: "query", schema: { type: "integer" } },
          {
            name: "actorId",
            in: "query",
            schema: {
              oneOf: [
                { type: "integer" },
                { type: "string", enum: ["system"] },
              ],
            },
          },
          {
            name: "search",
            in: "query",
            schema: { type: "string", maxLength: 200 },
          },
          { name: "eventType", in: "query", schema: { type: "string" } },
          { name: "startDate", in: "query", schema: { type: "string" } },
          { name: "endDate", in: "query", schema: { type: "string" } },
        ],
        responses: { 200: { description: "Filtered audit events" } },
      },
    },
    "/api/v1/audit/actors": {
      get: {
        tags: ["Audit Trail"],
        summary: "List Actors Recorded in Asset Audit Events",
        responses: {
          200: {
            description: "Audit actors, including system events if present",
          },
        },
      },
    },
  },
};
