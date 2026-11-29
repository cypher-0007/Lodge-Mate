import * as React from "react";
import {
  Bell,
  Building2,
  Clock3,
  MessageCircle,
  ShieldAlert,
  ShieldCheck,
  Zap,
} from "lucide-react";

import { cn } from "@/lib/utils";
import type { NotificationCategory } from "@/types/notifications";

interface NotificationIconProps {
  category: NotificationCategory;
  className?: string;
  iconClassName?: string;
  size?: "sm" | "md" | "lg";
}

export function NotificationIcon({
  category,
  className,
  iconClassName,
  size = "md",
}: NotificationIconProps) {
  const sizeStyles = {
    sm: "h-7 w-7 rounded-lg text-xs",
    md: "h-9 w-9 rounded-xl text-sm",
    lg: "h-11 w-11 rounded-2xl text-base",
  };

  const iconSizes = {
    sm: "h-3.5 w-3.5",
    md: "h-4 w-4",
    lg: "h-5 w-5",
  };

  switch (category) {
    case "inspection":
      return (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
            sizeStyles[size],
            className,
          )}
        >
          <Clock3 className={cn(iconSizes[size], iconClassName)} />
        </span>
      );

    case "message":
      return (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20",
            sizeStyles[size],
            className,
          )}
        >
          <MessageCircle className={cn(iconSizes[size], iconClassName)} />
        </span>
      );

    case "listing_moderation":
      return (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
            sizeStyles[size],
            className,
          )}
        >
          <Building2 className={cn(iconSizes[size], iconClassName)} />
        </span>
      );

    case "verification":
      return (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-primary/10 text-primary border border-primary/25",
            sizeStyles[size],
            className,
          )}
        >
          <ShieldCheck className={cn(iconSizes[size], iconClassName)} />
        </span>
      );

    case "beta_pass":
      return (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30",
            sizeStyles[size],
            className,
          )}
        >
          <Zap className={cn(iconSizes[size], iconClassName)} />
        </span>
      );

    case "account_security":
      return (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-destructive/10 text-destructive border border-destructive/25",
            sizeStyles[size],
            className,
          )}
        >
          <ShieldAlert className={cn(iconSizes[size], iconClassName)} />
        </span>
      );

    case "system_announcement":
    default:
      return (
        <span
          className={cn(
            "flex shrink-0 items-center justify-center bg-primary/10 text-primary border border-primary/20",
            sizeStyles[size],
            className,
          )}
        >
          <Bell className={cn(iconSizes[size], iconClassName)} />
        </span>
      );
  }
}

export function getCategoryBadgeLabel(category: NotificationCategory): string {
  switch (category) {
    case "inspection":
      return "Inspection";
    case "message":
      return "Message";
    case "listing_moderation":
      return "Listing";
    case "verification":
      return "Verification";
    case "beta_pass":
      return "Beta Lodges";
    case "account_security":
      return "Security";
    case "system_announcement":
    default:
      return "Notice";
  }
}
