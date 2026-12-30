import type { LoginValues } from "./auth.schema";

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  departmentName?: string | null;
  roles: string[];
  mustChangePassword: boolean;
  sessionVersion: number;
}

export type DemoAccount = LoginValues & {
  label: string;
  firstName: string;
  lastName: string;
};

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}
