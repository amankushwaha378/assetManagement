import type { Server as SocketIOServer } from "socket.io";
import { parse } from "hono/utils/cookie";
import { resolveSession } from "@/common/middlewares/auth.middleware";
import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";

type SocketSession = NonNullable<Awaited<ReturnType<typeof resolveSession>>>;

class SocketService {
  private io: SocketIOServer | null = null;

  public init(io: SocketIOServer) {
    this.io = io;
    console.log("⚡ Socket.IO initialized");

    io.use(async (socket, next) => {
      try {
        const token = parse(
          socket.handshake.headers.cookie ?? "",
          "auth_token",
        ).auth_token;
        const session = token ? await resolveSession(token) : null;
        if (
          !session ||
          session.user.mustChangePassword ||
          session.expiresAt <= Date.now()
        ) {
          return next(new Error("Authentication required"));
        }
        socket.data.session = session;
        next();
      } catch {
        next(new Error("Authentication required"));
      }
    });
    io.on("connection", async (socket) => {
      const { user, expiresAt, version } = socket.data.session as SocketSession;
      try {
        const account = await db.query.users.findFirst({
          where: eq(users.id, user.id),
          columns: {
            isActive: true,
            mustChangePassword: true,
            sessionVersion: true,
          },
        });
        if (
          !socket.connected ||
          !account?.isActive ||
          account.mustChangePassword ||
          account.sessionVersion !== version
        ) {
          return void socket.disconnect(true);
        }
        await socket.join([
          `user:${user.id}`,
          ...user.roles.map((role) => `role:${role}`),
        ]);
      } catch {
        return void socket.disconnect(true);
      }
      if (!socket.connected) return;
      const expiryTimer = setTimeout(
        () => socket.disconnect(true),
        Math.min(2_147_483_647, Math.max(0, expiresAt - Date.now())),
      );
      socket.once("disconnect", () => clearTimeout(expiryTimer));
    });
  }

  public disconnectSessionVersion(userId: number, version: number) {
    if (!this.io) return;
    for (const socket of this.io.sockets.sockets.values()) {
      const session = socket.data.session as SocketSession;
      if (session.user.id === userId && session.version === version)
        socket.disconnect(true);
    }
  }

  public emitToUser(userId: number, event: string, payload: any) {
    if (!this.io) return;
    this.io.to(`user:${userId}`).emit(event, payload);
  }

  public emitToRole(role: string, event: string, payload: any) {
    if (!this.io) return;
    this.io.to(`role:${role}`).emit(event, payload);
  }

  public broadcast(event: string, payload: any) {
    if (!this.io) return;
    this.io.emit(event, payload);
  }
}

export const socketService = new SocketService();
