import {
  Building2,
  FileText,
  Layers3,
  Tags,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { AccessRole } from "@/shared/auth/lib/permissions";

export const administrationTabsBySection = {
  users: {
    path: "users",
    label: "Users",
    icon: UsersRound,
    role: "directory",
  },
  departments: {
    path: "departments",
    label: "Departments",
    icon: Building2,
    role: "admin",
  },
  categories: {
    path: "categories",
    label: "Categories",
    icon: Tags,
    role: "operator",
  },
  models: {
    path: "models",
    label: "Models",
    icon: Layers3,
    role: "operator",
  },
  receiptPolicy: {
    path: "receipt-policy",
    label: "Asset Use Policy",
    icon: FileText,
    role: "admin",
  },
} satisfies Record<string, {
  path: string;
  label: string;
  icon: LucideIcon;
  role: AccessRole;
}>;

export const administrationTabs = Object.values(administrationTabsBySection);
