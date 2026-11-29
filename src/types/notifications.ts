export type NotificationCategory =
  | "inspection"
  | "message"
  | "listing_moderation"
  | "verification"
  | "beta_pass"
  | "system_announcement"
  | "account_security";

export type NotificationRole = "student" | "landlord" | "agent" | "admin" | "all";

export interface AppNotification {
  id: string;
  recipient_id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  href: string;
  is_read: boolean;
  created_at: string;
  metadata?: Record<string, unknown>;
  target_roles?: NotificationRole[];
  status?: string;
}

export interface NotificationFilterState {
  status: "all" | "unread";
  category: NotificationCategory | "all";
}

export interface NotificationGroup {
  label: "Today" | "This Week" | "Earlier";
  items: AppNotification[];
}
