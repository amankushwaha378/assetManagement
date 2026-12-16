export type DataScope = "ALL" | "TEAM" | "OWN" | "ASSIGNED";

export interface UserPermission {
  name: string;
  dataScope: DataScope;
}

export interface AuthUser {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  departmentId: number | null;
  departmentName?: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  roles: string[];
  permissions: UserPermission[];
}

export interface JwtPayload {
  userId: number;
  email: string;
  roles: string[];
  sessionVersion?: number;
  iat?: number;
  exp?: number;
}

export class AppError extends Error {
  public statusCode: 400 | 401 | 403 | 404 | 409 | 422 | 500 | 503;
  public details?: Record<string, any>;

  constructor(
    message: string,
    statusCode: 400 | 401 | 403 | 404 | 409 | 422 | 500 | 503 = 400,
    details?: Record<string, any>
  ) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.details = details;
  }
}
