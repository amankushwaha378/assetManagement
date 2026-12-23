import { serve } from "@hono/node-server";
import { Server as SocketIOServer } from "socket.io";
import { app } from "./app";
import { env } from "./config/env";
import { socketService } from "./common/services/socket.service";

const server = serve(
  {
    fetch: app.fetch,
    port: env.PORT,
  },
  (info) => {
    console.log(
      `Asset Management API running on http://localhost:${info.port}`,
    );
  },
);

// Attach Socket.IO to the HTTP server on the same port
const socketOrigins = new Set([
  env.CLIENT_URL,
  ...(env.NODE_ENV === "production"
    ? []
    : ["http://localhost:5173", "http://localhost:3000"]),
]);
const io = new SocketIOServer(server, {
  cors: {
    origin: [...socketOrigins],
    credentials: true,
  },
  allowRequest: (request, callback) => {
    const origin = request.headers.origin;
    callback(null, !origin || socketOrigins.has(origin));
  },
});

socketService.init(io);

if (env.ENABLE_BACKGROUND_JOBS) {
  void import("./jobs")
    .then(({ initJobs }) => initJobs())
    .catch((err) => {
      console.warn("⚠️ Background jobs initialization deferred:", err.message);
    });
} else {
  console.log("Scheduled reminder jobs are disabled.");
}
