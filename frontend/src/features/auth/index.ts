// Pages
export { LoginPage } from "./pages/LoginPage";
export { ChangePasswordPage } from "./pages/ChangePasswordPage";

// Components
export { ChangePasswordForm } from "./components/change-password-form";

// Guards
export { Restricted } from "./guards/restricted";

// Hooks and session management
export {
  clearPrivateQueries,
  sessionKey,
  useSession,
  useSignOut,
} from "./hooks/useAuth";

// Permissions
export {
  canAccess,
  canApproveRequests,
  isOperator,
} from "./lib/permissions";

// Types
export type { AccessRole } from "./lib/permissions";
export type { User } from "./lib/auth.types";
