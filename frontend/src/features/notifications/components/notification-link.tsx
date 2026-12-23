import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";

export function NotificationLink() {
  const query = useQuery({
    queryKey: ["notifications", "unread-count"],
    queryFn: ({ signal }) =>
      api<{ unreadCount: number }>("/notifications/unread-count", { signal }),
    refetchInterval: 60_000,
  });
  const count = query.data?.data.unreadCount ?? 0;
  return (
    <Button asChild variant="ghost" size="icon" className="relative">
      <Link to="/notifications" aria-label={`Notifications, ${count} unread`}>
        <Bell />
        {count > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0 right-0 rounded-full bg-primary px-1 text-[10px] text-primary-foreground"
          >
            {count > 99 ? "99+" : count}
          </span>
        )}
      </Link>
    </Button>
  );
}
