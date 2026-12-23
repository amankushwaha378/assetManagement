import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { io } from "socket.io-client";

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

export function useNotificationSocket(userId: number, sessionVersion: number) {
  const queryClient = useQueryClient();
  useEffect(() => {
    const socket = io();
    socket.on("connect", () => {
      void queryClient.invalidateQueries({ queryKey: ["notifications"] });
    });
    socket.onAny((event: string) => {
      const affected = affectedQueries[event];
      if (!affected) return;
      for (const key of [...affected, "dashboard"]) {
        void queryClient.invalidateQueries({ queryKey: [key] });
      }
    });
    return () => {
      socket.disconnect();
    };
  }, [queryClient, userId, sessionVersion]);
}
