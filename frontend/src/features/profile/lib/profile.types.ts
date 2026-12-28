import type { User } from "@/features/auth";

export interface Profile extends Pick<
  User,
  "id" | "firstName" | "lastName" | "email" | "roles"
> {
  department: {
    name: string;
    manager: Pick<User, "firstName" | "lastName"> | null;
  } | null;
  isActive: boolean;
  createdAt: string;
}
