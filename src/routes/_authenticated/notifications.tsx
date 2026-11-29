import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CheckCheck, Inbox, RefreshCw, Check, ArrowRight } from "lucide-react";
import { useMemo, useState } from "react";

import { DashboardShell, StatusPill } from "@/components/dashboard-shell";
import { Button } from "@/components/ui/button";
import { NotificationIcon, getCategoryBadgeLabel } from "@/components/notification-icon";
import { formatTimeAgo } from "@/components/notification-bell";
import { useAuth } from "@/lib/auth-context";
import { groupNotifications, useNotifications } from "@/lib/notifications-service";
import { cn } from "@/lib/utils";
import type { AppNotification, NotificationCategory } from "@/types/notifications";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({
    meta: [
      { title: "Notification Centre — LodgeMate" },
      {
        name: "description",
        content: "Stay updated on campus lodge inspections, provider messages, listing reviews, and announcements.",
      },
    ],
  }),
  component: NotificationsPage,
});

const CATEGORIES: { label: string; value: NotificationCategory | "all" }[] = [
  { label: "All updates", value: "all" },
  { label: "Inspections", value: "inspection" },
  { label: "Messages", value: "message" },
  { label: "Listings", value: "listing_moderation" },
  { label: "Verification", value: "verification" },
  { label: "Beta Lodges", value: "beta_pass" },
  { label: "Announcements", value: "system_announcement" },
];

function NotificationsPage() {
  const { user, isHost, providerType } = useAuth();
  const role = providerType === "agent" ? "agent" : isHost ? "landlord" : "student";
  const navigate = useNavigate();

  const {
    notifications,
    unreadCount,
    unreadIds,
    markAllAsRead,
    markAsRead,
    isLoading,
    error,
    refetch,
  } = useNotifications(user?.id, role, providerType);

  const [statusFilter, setStatusFilter] = useState<"all" | "unread">("all");
  const [categoryFilter, setCategoryFilter] = useState<NotificationCategory | "all">("all");

  // Filter items
  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      const matchesStatus = statusFilter === "all" || !item.is_read;
      const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
      return matchesStatus && matchesCategory;
    });
  }, [notifications, statusFilter, categoryFilter]);

  // Group items chronologically
  const groupedNotifications = useMemo(() => {
    return groupNotifications(filteredNotifications);
  }, [filteredNotifications]);

  const handleCardClick = (notification: AppNotification) => {
    markAsRead(notification.id);
    if (notification.href) {
      navigate({ to: notification.href as any });
    }
  };

  return (
    <DashboardShell
      title="Notifications"
      subtitle="Keep up with inspection requests, host messages, and listing reviews from your LodgeMate account."
    >
      <div className="space-y-6">
        {/* Top Control Bar with Unread Count & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 sm:p-5 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-foreground">
                Activity Feed
              </h2>
              {unreadCount > 0 ? (
                <span className="inline-flex items-center rounded-full bg-primary/10 border border-primary/25 px-2.5 py-0.5 text-xs font-bold text-primary">
                  {unreadCount} unread
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-muted border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                  All caught up
                </span>
              )}
            </div>
            <p className="mt-1 text-xs sm:text-sm text-muted-foreground">
              {unreadCount > 0
                ? `You have ${unreadCount} unread ${unreadCount === 1 ? "notification" : "notifications"} requiring your attention.`
                : "You’re all caught up with your campus lodge updates."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={markAllAsRead}
              disabled={unreadCount === 0}
              className="h-9 gap-1.5 rounded-xl text-xs font-semibold cursor-pointer"
            >
              <CheckCheck className="h-4 w-4" />
              <span>Mark all as read</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              className="h-9 w-9 p-0 rounded-xl text-muted-foreground hover:text-foreground cursor-pointer"
              title="Refresh notifications"
              aria-label="Refresh notifications"
            >
              <RefreshCw className={cn("h-4 w-4", isLoading && "animate-spin text-primary")} />
            </Button>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="space-y-3">
          {/* Status filter: All vs Unread */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-border bg-muted/40 p-1">
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className={cn(
                  "rounded-lg px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                  statusFilter === "all"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                All updates ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter("unread")}
                className={cn(
                  "rounded-lg px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                  statusFilter === "unread"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span>Unread</span>
                {unreadCount > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold px-1">
                    {unreadCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Category Pills Filter */}
          <div className="flex overflow-x-auto pb-1 gap-1.5 no-scrollbar">
            {CATEGORIES.map((cat) => {
              const count = cat.value === "all"
                ? notifications.length
                : notifications.filter((n) => n.category === cat.value).length;
              if (cat.value !== "all" && count === 0) return null;

              const isSelected = categoryFilter === cat.value;
              return (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setCategoryFilter(cat.value)}
                  className={cn(
                    "whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium transition-all cursor-pointer shrink-0",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground font-semibold shadow-xs"
                      : "border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  {cat.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Notification Feed Body */}
        {isLoading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card p-12 text-center">
            <RefreshCw className="h-6 w-6 animate-spin text-primary mb-3" />
            <p className="text-sm font-semibold text-foreground">Loading notifications…</p>
            <p className="mt-1 text-xs text-muted-foreground">Checking for recent inspections and updates.</p>
          </div>
        ) : error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
            <p className="font-semibold">Unable to load notifications</p>
            <p className="mt-1 text-xs text-muted-foreground">Please check your network connection and try again.</p>
            <Button variant="outline" size="sm" onClick={() => refetch()} className="mt-3">
              Try again
            </Button>
          </div>
        ) : groupedNotifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 p-12 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground/60 mb-3">
              <Inbox className="h-6 w-6" />
            </div>
            <h3 className="font-display text-base font-bold text-foreground">
              {statusFilter === "unread"
                ? "You’re all caught up!"
                : categoryFilter !== "all"
                  ? "No updates in this category"
                  : "No notifications yet"}
            </h3>
            <p className="mt-1 max-w-sm text-xs sm:text-sm text-muted-foreground leading-relaxed">
              {statusFilter === "unread"
                ? "There are no unread notifications right now. Check back later for new inspection responses or host messages."
                : categoryFilter !== "all"
                  ? "No notifications match the chosen filter. Try selecting 'All updates' to see previous activity."
                  : "New inspection requests, host replies, and verified accommodation updates will appear here."}
            </p>
            {(statusFilter === "unread" || categoryFilter !== "all") && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusFilter("all");
                  setCategoryFilter("all");
                }}
                className="mt-4 rounded-xl text-xs font-semibold cursor-pointer"
              >
                Reset filters
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {groupedNotifications.map((group) => (
              <div key={group.label} className="space-y-3">
                <div className="flex items-center gap-2 px-1">
                  <h3 className="font-display text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </h3>
                  <div className="h-px flex-1 bg-border/60" />
                </div>

                <ul className="space-y-2.5">
                  {group.items.map((item) => {
                    const isUnread = !item.is_read;
                    return (
                      <li key={item.id}>
                        <div
                          onClick={() => handleCardClick(item)}
                          className={cn(
                            "group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border p-4 sm:p-4.5 transition-all cursor-pointer",
                            isUnread
                              ? "border-primary/40 bg-primary/[0.035] shadow-xs hover:border-primary hover:bg-primary/[0.05]"
                              : "border-border bg-card hover:border-border/80 hover:bg-accent/30",
                          )}
                        >
                          <div className="flex items-start gap-3.5 min-w-0 flex-1">
                            <NotificationIcon category={item.category} size="md" className="mt-0.5" />

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                                  {getCategoryBadgeLabel(item.category)}
                                </span>

                                {item.status && <StatusPill status={item.status} />}

                                <span className="text-xs text-muted-foreground">
                                  · {formatTimeAgo(item.created_at)}
                                </span>
                              </div>

                              <h4
                                className={cn(
                                  "mt-1 text-sm tracking-tight text-foreground",
                                  isUnread ? "font-bold" : "font-semibold",
                                )}
                              >
                                {item.title}
                              </h4>

                              <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed line-clamp-2">
                                {item.body}
                              </p>
                            </div>
                          </div>

                          {/* Right Controls */}
                          <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 sm:pt-0 border-t border-border/50 sm:border-0 shrink-0">
                            {isUnread ? (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  markAsRead(item.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer transition-colors"
                                title="Mark as read"
                              >
                                <Check className="h-3.5 w-3.5 text-primary" />
                                <span>Mark read</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-muted-foreground/60 hidden sm:inline">
                                Read
                              </span>
                            )}

                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary group-hover:translate-x-0.5 transition-transform">
                              <span>Open</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </span>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
