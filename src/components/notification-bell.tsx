import * as React from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Bell, CheckCheck, ChevronRight, Inbox, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { NotificationIcon } from "@/components/notification-icon";
import { cn } from "@/lib/utils";
import type { AppNotification } from "@/types/notifications";

export interface NotificationBellProps {
  notifications: AppNotification[];
  unreadCount: number;
  unreadIds: Set<string>;
  onMarkAllAsRead: () => void;
  onMarkAsRead: (id: string) => void;
  isLoading?: boolean | undefined;
  className?: string | undefined;
  onAction?: (() => void) | undefined;
}

export function formatTimeAgo(dateString: string): string {
  try {
    const timestamp = new Date(dateString).getTime();
    if (isNaN(timestamp)) return "Recent";
    const diffMs = Date.now() - timestamp;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHours = Math.floor(diffMin / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(dateString).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "Recent";
  }
}

export function NotificationBell({
  notifications,
  unreadCount,
  unreadIds,
  onMarkAllAsRead,
  onMarkAsRead,
  isLoading = false,
  className,
  onAction,
}: NotificationBellProps) {
  const [open, setOpen] = React.useState(false);
  const navigate = useNavigate();

  // Preview up to 5 recent notifications in the dropdown
  const previewItems = React.useMemo(() => notifications.slice(0, 5), [notifications]);

  const handleItemClick = (notification: AppNotification) => {
    onMarkAsRead(notification.id);
    setOpen(false);
    onAction?.();
    navigate({ to: notification.href as any });
  };

  const handleViewAll = () => {
    setOpen(false);
    onAction?.();
    navigate({ to: "/notifications" });
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("relative h-9 w-9 rounded-xl text-muted-foreground hover:text-foreground cursor-pointer", className)}
          aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
          title="Notifications"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span
              className={cn(
                "absolute -right-0.5 -top-0.5 flex items-center justify-center rounded-full bg-destructive text-destructive-foreground font-bold shadow-xs",
                unreadCount > 9 ? "h-4 min-w-4 px-1 text-[9px]" : "h-4 w-4 text-[10px]",
              )}
            >
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        side="bottom"
        sideOffset={8}
        collisionPadding={12}
        className="w-[min(380px,calc(100vw-24px))] rounded-2xl border border-border bg-card p-0 shadow-2xl overflow-hidden z-50"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/80 px-4 py-3 bg-muted/20">
          <div className="flex items-center gap-2">
            <h3 className="font-display text-sm font-bold text-foreground">Notifications</h3>
            {unreadCount > 0 ? (
              <span className="rounded-full bg-primary/10 border border-primary/20 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {unreadCount} unread
              </span>
            ) : (
              <span className="text-[11px] text-muted-foreground">All caught up</span>
            )}
          </div>

          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={onMarkAllAsRead}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-muted-foreground hover:text-foreground disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
          >
            <CheckCheck className="h-3 w-3" />
            <span>Mark all read</span>
          </button>
        </div>

        {/* Content List */}
        <div className="max-h-[min(380px,calc(100vh-180px))] overflow-y-auto divide-y divide-border/50">
          {isLoading ? (
            <div className="flex items-center justify-center gap-2 p-8 text-xs text-muted-foreground">
              <RefreshCw className="h-4 w-4 animate-spin text-primary" />
              <span>Loading updates…</span>
            </div>
          ) : previewItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-8 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted text-muted-foreground/60 mb-2">
                <Inbox className="h-5 w-5" />
              </div>
              <p className="text-xs font-semibold text-foreground">No notifications yet</p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Inspection updates and announcements will appear here.
              </p>
            </div>
          ) : (
            previewItems.map((item) => {
              const isUnread = !item.is_read || unreadIds.has(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={cn(
                    "w-full text-left p-3.5 flex items-start gap-3 transition-colors hover:bg-accent/40 cursor-pointer",
                    isUnread ? "bg-primary/[0.035]" : "bg-transparent",
                  )}
                >
                  <NotificationIcon category={item.category} size="sm" className="mt-0.5 shrink-0" />

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={cn(
                          "text-xs leading-snug line-clamp-2",
                          isUnread ? "font-bold text-foreground" : "font-medium text-foreground/85",
                        )}
                      >
                        {item.title}
                      </p>
                      <span className="text-[10px] text-muted-foreground shrink-0 mt-0.5 whitespace-nowrap">
                        {formatTimeAgo(item.created_at)}
                      </span>
                    </div>

                    <p className="mt-1 text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                      {item.body}
                    </p>
                  </div>

                  {isUnread && (
                    <span
                      className="mt-1 h-2 w-2 rounded-full bg-primary shrink-0 ring-2 ring-primary/20"
                      aria-label="Unread notification"
                    />
                  )}
                </button>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-border/80 bg-muted/15 p-2 sm:p-2.5 text-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleViewAll}
            className="w-full h-8 justify-center gap-1.5 rounded-xl text-xs font-semibold text-primary hover:text-primary hover:bg-primary/10 cursor-pointer"
          >
            <span>View all in Notification Centre</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
