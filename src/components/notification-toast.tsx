import * as React from "react";
import { toast } from "sonner";
import { X, ChevronRight } from "lucide-react";

import { NotificationIcon, getCategoryBadgeLabel } from "@/components/notification-icon";
import type { AppNotification } from "@/types/notifications";

const notifiedIds = new Set<string>();

export interface ShowNotificationToastOptions {
  onView?: () => void;
  duration?: number;
}

/**
 * Check if a notification should be suppressed (e.g. user already viewing that conversation in /messages)
 */
function shouldSuppressNotification(notification: AppNotification): boolean {
  if (typeof window === "undefined") return true;

  // Already shown in this session
  if (notifiedIds.has(notification.id)) return true;

  // Check if message notification and user is currently on the conversation route
  if (notification.category === "message") {
    const pathname = window.location.pathname;
    const search = window.location.search;
    const conversationId = notification.metadata?.["conversation_id"];
    if (pathname.includes("/messages") && conversationId && search.includes(`c=${conversationId}`)) {
      return true;
    }
  }

  return false;
}

/**
 * Show a tasteful, accessible notification pop-up
 */
export function showNotificationToast(
  notification: AppNotification,
  options?: ShowNotificationToastOptions,
): void {
  if (shouldSuppressNotification(notification)) return;

  notifiedIds.add(notification.id);

  toast.custom(
    (t) => (
      <div
        className="w-full max-w-sm overflow-hidden rounded-2xl border border-border bg-card/95 p-3.5 shadow-xl backdrop-blur-md transition-all duration-200 animate-in fade-in-0 slide-in-from-top-2 sm:slide-in-from-bottom-2"
        role="alert"
        aria-live="polite"
      >
        <div className="flex items-start gap-3">
          <NotificationIcon category={notification.category} size="md" />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                {getCategoryBadgeLabel(notification.category)}
              </span>
              <span className="text-[10px] text-muted-foreground">· Just now</span>
            </div>

            <p className="mt-0.5 text-xs font-bold text-foreground truncate">
              {notification.title}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground line-clamp-2 leading-relaxed">
              {notification.body}
            </p>

            <div className="mt-2.5 flex items-center justify-between gap-2 pt-1 border-t border-border/40">
              <button
                type="button"
                onClick={() => {
                  toast.dismiss(t);
                  if (options?.onView) {
                    options.onView();
                  } else if (notification.href) {
                    window.location.href = notification.href;
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
              >
                <span>View details</span>
                <ChevronRight className="h-3 w-3" />
              </button>

              <button
                type="button"
                onClick={() => toast.dismiss(t)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer transition-colors"
                aria-label="Dismiss notification"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    ),
    {
      duration: options?.duration ?? 6000,
      id: notification.id,
    },
  );
}
