import { env } from "@/config/env";

export const demoAccountsEnabled =
  env.NODE_ENV === "development" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(env.DATABASE_URL).hostname,
  );

// These credentials are intentionally public and reserved for local demo accounts.
export const demoPassword = "AssetFlowDemo@2026";

export const demoAccounts = [
  {
    role: "ADMIN",
    label: "Admin",
    firstName: "Aman",
    lastName: "Kushwaha",
    email: "aman@user.test",
  },
  {
    role: "ASSET_MANAGER",
    label: "Asset Manager",
    firstName: "Neel",
    lastName: "Iyer",
    email: "neel@user.test",
  },
  {
    role: "MANAGER",
    label: "Manager",
    firstName: "Riya",
    lastName: "Kapoor",
    email: "riya@user.test",
  },
  {
    role: "EMPLOYEE",
    label: "Employee",
    firstName: "Maya",
    lastName: "Rao",
    email: "maya@user.test",
  },
  {
    role: "TECHNICIAN",
    label: "Technician",
    firstName: "Ishaan",
    lastName: "Patel",
    email: "ishaan@user.test",
  },
] as const;
