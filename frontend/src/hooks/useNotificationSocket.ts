import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io, type Socket } from "socket.io-client";

const affectedQueries: Record<string, string[]> = {
  new_notification: ["notifications"],
  overdue_return: ["notifications", "returns"],
  request_submitted: ["notifications", "requests"],
  new_asset_request: ["notifications", "requests"],
  request_decision: ["notifications", "requests"],
  request_approved_for_fulfillment: ["requests"],
  asset_assigned: ["notifications", "assignments", "assets", "requests"],
  receipt_confirmed: ["notifications", "assignments", "assets", "requests"],
  return_initiated: ["notifications", "returns", "assignments"],
  return_completed: [
    "notifications",
    "returns",
    "assignments",
    "assets",
    "requests",
    "damage-reports",
  ],
  damage_reported: [
    "damage-reports",
    "assets",
    "assignments",
    "maintenance-tasks",
    "returns",
  ],
  damage_report_reviewed: [
    "notifications",
    "damage-reports",
    "assets",
    "assignments",
    "maintenance-tasks",
    "returns",
  ],
  task_assigned: ["notifications", "maintenance-tasks"],
  maintenance_scheduled: ["maintenance-tasks", "assets", "damage-reports"],
  maintenance_updated: ["maintenance-tasks", "assets", "damage-reports"],
  license_assigned: ["notifications", "licenses"],
};

export function useNotificationSocket(
  userId: number,
  sessionVersion: number,
) {
  const queryClient = useQueryClient();

  useEffect(() => {
    const socket = io();

    // Refresh notifications when the socket connects or reconnects.
    socket.on("connect", () => {
      void queryClient.invalidateQueries({
        queryKey: ["notifications"],
      });
    });

    // Refresh affected queries when a backend event is received.
    socket.onAny((event: string) => {
      if (!Object.hasOwn(affectedQueries, event)) {
        return;
      }

      const queryKeys = affectedQueries[event];

      for (const key of queryKeys) {
        void queryClient.invalidateQueries({
          queryKey: [key],
        });
      }

      void queryClient.invalidateQueries({
        queryKey: ["dashboard"],
      });
    });

    // Disconnect when the workspace unmounts or the session changes.
    return () => {
      socket.disconnect();
    };
  }, [queryClient, userId, sessionVersion]);
}