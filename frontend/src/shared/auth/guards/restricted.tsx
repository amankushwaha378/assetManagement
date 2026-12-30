import type { ReactNode } from "react";
import { useOutletContext } from "react-router-dom";
import { AccessDenied } from "@/components/common/feedback";
import { canAccess, type AccessRole } from "../lib/permissions";
import type { User } from "../lib/auth.types";

export function Restricted({
  render,
  role = "operator",
}: {
  render: (user: User) => ReactNode;
  role?: AccessRole;
}) {
  const user = useOutletContext<User>();
  return canAccess(user, role) ? render(user) : <AccessDenied />;
}
