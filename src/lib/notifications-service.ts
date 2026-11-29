import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import type { AppNotification, NotificationCategory, NotificationGroup } from "@/types/notifications";

const NOTIFICATIONS_READ_KEY = "lodgemate-notifications-read-v2";
const NOTIFICATIONS_LOCAL_KEY = "lodgemate-notifications-local-v2";
const NOTIFICATIONS_EVENT = "lodgemate-notifications-updated";

// Helper to retrieve set of read notification IDs for a user
export function getReadNotificationIds(userId: string): Set<string> {
  if (typeof window === "undefined" || !userId) return new Set();
  try {
    const raw = window.localStorage.getItem(`${NOTIFICATIONS_READ_KEY}:${userId}`);
    return new Set(raw ? JSON.parse(raw) : []);
  } catch {
    return new Set();
  }
}

// Helper to save read notification IDs
export function saveReadNotificationIds(userId: string, ids: Set<string>): void {
  if (typeof window === "undefined" || !userId) return;
  try {
    window.localStorage.setItem(`${NOTIFICATIONS_READ_KEY}:${userId}`, JSON.stringify(Array.from(ids)));
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT, { detail: { userId } }));
  } catch (err) {
    console.warn("Failed to persist notification read state:", err);
  }
}

// Helper to retrieve locally injected notifications (e.g. from user actions in session)
export function getLocalNotifications(userId: string): AppNotification[] {
  if (typeof window === "undefined" || !userId) return [];
  try {
    const raw = window.localStorage.getItem(`${NOTIFICATIONS_LOCAL_KEY}:${userId}`);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

// Helper to append a local notification
export function appendLocalNotification(notification: AppNotification): void {
  if (typeof window === "undefined" || !notification.recipient_id) return;
  try {
    const current = getLocalNotifications(notification.recipient_id);
    const updated = [notification, ...current.filter((n) => n.id !== notification.id)].slice(0, 50);
    window.localStorage.setItem(`${NOTIFICATIONS_LOCAL_KEY}:${notification.recipient_id}`, JSON.stringify(updated));
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_EVENT, { detail: { userId: notification.recipient_id } }));
  } catch (err) {
    console.warn("Failed to append local notification:", err);
  }
}

// Pre-defined role-specific onboarding & policy announcements (Clean platform notices)
function getRoleAnnouncements(userId: string, role: string, providerType?: string | null): AppNotification[] {
  const announcements: AppNotification[] = [];
  const baseTime = "2026-11-20T10:00:00.000Z";

  // Common Announcement for all users
  announcements.push({
    id: `announcement:welcome-platform:${userId}`,
    recipient_id: userId,
    category: "system_announcement",
    title: "Welcome to LodgeMate Campus Housing",
    body: "Find, inspect, and secure verified student lodges around MOUAU and ABSU campuses with zero unverified agent exploitation.",
    href: "/how-it-works",
    is_read: false,
    created_at: baseTime,
    target_roles: ["all"],
  });

  // Account Security Tip
  announcements.push({
    id: `announcement:security-safety:${userId}`,
    recipient_id: userId,
    category: "account_security",
    title: "Safety Advisory: Never Pay Advance Before Physical Inspection",
    body: "Always inspect lodges in person during daylight hours and confirm caretaker identity before making payment commitments.",
    href: "/safety",
    is_read: false,
    created_at: "2026-11-22T08:30:00.000Z",
    target_roles: ["all"],
  });

  if (role === "student") {
    announcements.push({
      id: `announcement:student-beta-pass:${userId}`,
      recipient_id: userId,
      category: "beta_pass",
      title: "Unlock Direct Host Access with Beta Lodges",
      body: "Activate your Beta Access Pass to unlock direct caretaker contacts, private video walkthroughs, and verified inspection reports.",
      href: "/beta-lodges",
      is_read: false,
      created_at: "2026-11-24T14:00:00.000Z",
      target_roles: ["student"],
    });
  } else if (providerType === "agent") {
    announcements.push({
      id: `announcement:agent-guidelines:${userId}`,
      recipient_id: userId,
      category: "verification",
      title: "Agent Verification & Listing Guidelines",
      body: "Independent agents must submit physical management authorization for each listed lodge before accommodation opens to student viewings.",
      href: "/verify-provider",
      is_read: false,
      created_at: "2026-11-24T12:00:00.000Z",
      target_roles: ["agent"],
    });
  } else {
    // Landlord
    announcements.push({
      id: `announcement:landlord-verification:${userId}`,
      recipient_id: userId,
      category: "verification",
      title: "Provider Trust Badge & Verification",
      body: "Complete identity and property proof verification to receive your verified host trust badge and fast-track inspection requests.",
      href: "/verify-provider",
      is_read: false,
      created_at: "2026-11-24T12:00:00.000Z",
      target_roles: ["landlord"],
    });
  }

  return announcements;
}

/**
 * Main hook that aggregates notifications for the authenticated user:
 * 1. Live inspections where the user is student or host
 * 2. Live host listings and moderation reviews
 * 3. Role-specific platform announcements
 * 4. In-session local event notifications
 * 5. Future Supabase notifications table integration
 */
export function useNotifications(
  userId: string | undefined,
  role: "student" | "landlord" | "agent" | "admin" = "student",
  providerType?: "landlord" | "agent" | null,
) {
  const qc = useQueryClient();
  const isHost = role === "landlord" || role === "agent";
  const [readIds, setReadIds] = useState<Set<string>>(() => (userId ? getReadNotificationIds(userId) : new Set()));

  // Sync read IDs on mount or storage events
  useEffect(() => {
    if (!userId) {
      setReadIds(new Set());
      return;
    }
    setReadIds(getReadNotificationIds(userId));

    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<{ userId?: string }>;
      if (!customEvent.detail?.userId || customEvent.detail.userId === userId) {
        setReadIds(getReadNotificationIds(userId));
      }
    };

    window.addEventListener(NOTIFICATIONS_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(NOTIFICATIONS_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [userId]);

  // Query Inspections
  const inspectionsQuery = useQuery({
    queryKey: ["user-notifications-inspections", userId],
    enabled: !!userId,
    refetchInterval: 30_000,
    queryFn: async () => {
      if (!isSupabaseConfigured()) return [];
      const { data, error } = await (supabase as any)
        .from("inspections")
        .select("id, preferred_date, note, status, created_at, student_id, listings!inner(id, title, area, owner_id)")
        .order("created_at", { ascending: false })
        .limit(50);
      if (error) {
        console.warn("Notice loading notification inspections:", error.message);
        return [];
      }
      return data ?? [];
    },
  });

  // Query Host Listings
  const listingsQuery = useQuery({
    queryKey: ["user-notifications-listings", userId],
    enabled: !!userId && isHost,
    refetchInterval: 30_000,
    queryFn: async () => {
      if (!isSupabaseConfigured() || !isHost) return [];
      const { data, error } = await supabase
        .from("listings")
        .select("id, title, status, updated_at")
        .eq("owner_id", userId!)
        .order("updated_at", { ascending: false })
        .limit(20);
      if (error) {
        console.warn("Notice loading notification listings:", error.message);
        return [];
      }
      return data ?? [];
    },
  });

  // Consolidate all notifications
  const notifications: AppNotification[] = useMemo(() => {
    if (!userId) return [];
    const items: AppNotification[] = [];

    // 1. Map Inspections
    for (const insp of inspectionsQuery.data ?? []) {
      const isIncoming = isHost && insp.listings?.owner_id === userId;
      const isOutgoing = insp.student_id === userId;
      if (!isIncoming && !isOutgoing) continue;

      const dateLabel = insp.preferred_date
        ? new Date(`${insp.preferred_date}T00:00:00`).toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
          })
        : "Flexible date";

      let title = "Inspection update";
      let body = `${insp.listings?.title ?? "Accommodation space"} · ${dateLabel}`;
      const href = isIncoming ? "/host" : "/inspections";

      if (isIncoming) {
        if (insp.status === "pending") {
          title = "New student inspection request";
          body = `A student requested an inspection for ${insp.listings?.title ?? "your listing"} (${dateLabel}).`;
        } else if (insp.status === "confirmed") {
          title = "Inspection visit confirmed";
          body = `Inspection for ${insp.listings?.title ?? "your listing"} is scheduled for ${dateLabel}.`;
        } else if (insp.status === "declined") {
          title = "Inspection request declined";
          body = `You declined the inspection request for ${insp.listings?.title ?? "your listing"}.`;
        }
      } else {
        if (insp.status === "pending") {
          title = "Inspection request submitted";
          body = `Your request to view ${insp.listings?.title ?? "this space"} is awaiting host confirmation.`;
        } else if (insp.status === "confirmed") {
          title = "Inspection confirmed by host!";
          body = `The host confirmed your visit for ${insp.listings?.title ?? "this lodge"} on ${dateLabel}.`;
        } else if (insp.status === "declined") {
          title = "Inspection request declined";
          body = `The host was unable to accommodate the requested inspection time for ${insp.listings?.title ?? "this space"}.`;
        }
      }

      const notifId = `inspection:${insp.id}:${insp.status}`;
      items.push({
        id: notifId,
        recipient_id: userId,
        category: "inspection",
        title,
        body,
        href,
        status: insp.status,
        is_read: readIds.has(notifId),
        created_at: insp.created_at,
        metadata: { inspection_id: insp.id, listing_id: insp.listings?.id },
      });
    }

    // 2. Map Host Listings
    if (isHost) {
      for (const listing of listingsQuery.data ?? []) {
        let title = "Listing status updated";
        let body = listing.title;
        let category: NotificationCategory = "listing_moderation";

        if (listing.status === "approved") {
          title = "Listing approved and live";
          body = `"${listing.title}" is now verified and visible to campus students.`;
        } else if (listing.status === "rejected") {
          title = "Listing requires updates";
          body = `"${listing.title}" needs clarifications before approval. Review feedback in your host panel.`;
        } else if (listing.status === "removed") {
          title = "Listing marked as taken";
          body = `"${listing.title}" has been taken off active search.`;
        } else {
          title = "Listing in moderation queue";
          body = `"${listing.title}" is being reviewed by the LodgeMate campus team.`;
        }

        const notifId = `listing:${listing.id}:${listing.status}`;
        items.push({
          id: notifId,
          recipient_id: userId,
          category,
          title,
          body,
          href: "/host",
          status: listing.status,
          is_read: readIds.has(notifId),
          created_at: listing.updated_at,
          metadata: { listing_id: listing.id },
        });
      }
    }

    // 3. Platform Announcements
    const announcements = getRoleAnnouncements(userId, role, providerType);
    for (const ann of announcements) {
      items.push({
        ...ann,
        is_read: readIds.has(ann.id),
      });
    }

    // 4. In-session local notifications
    const localNotifs = getLocalNotifications(userId);
    for (const loc of localNotifs) {
      if (!items.some((existing) => existing.id === loc.id)) {
        items.push({
          ...loc,
          is_read: readIds.has(loc.id),
        });
      }
    }

    // Sort newest first
    return items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }, [userId, role, providerType, isHost, inspectionsQuery.data, listingsQuery.data, readIds]);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.is_read).length, [notifications]);
  const unreadIds = useMemo(
    () => new Set(notifications.filter((n) => !n.is_read).map((n) => n.id)),
    [notifications],
  );

  const markAsRead = (notificationId: string) => {
    if (!userId) return;
    const next = new Set(readIds);
    next.add(notificationId);
    setReadIds(next);
    saveReadNotificationIds(userId, next);
  };

  const markAllAsRead = () => {
    if (!userId) return;
    const next = new Set(readIds);
    for (const n of notifications) {
      next.add(n.id);
    }
    setReadIds(next);
    saveReadNotificationIds(userId, next);
  };

  const refetch = async () => {
    await Promise.all([
      inspectionsQuery.refetch(),
      isHost ? listingsQuery.refetch() : Promise.resolve(),
    ]);
  };

  return {
    notifications,
    unreadCount,
    unreadIds,
    readIds,
    markAsRead,
    markAllAsRead,
    isLoading: inspectionsQuery.isLoading || (isHost && listingsQuery.isLoading),
    error: inspectionsQuery.error ?? (isHost ? listingsQuery.error : null),
    refetch,
  };
}

/**
 * Group notifications chronologically into Today, This Week, and Earlier
 */
export function groupNotifications(notifications: AppNotification[]): NotificationGroup[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfSevenDaysAgo = startOfToday - 7 * 24 * 60 * 60 * 1000;

  const todayItems: AppNotification[] = [];
  const thisWeekItems: AppNotification[] = [];
  const earlierItems: AppNotification[] = [];

  for (const item of notifications) {
    const time = new Date(item.created_at).getTime();
    if (isNaN(time)) {
      earlierItems.push(item);
    } else if (time >= startOfToday) {
      todayItems.push(item);
    } else if (time >= startOfSevenDaysAgo) {
      thisWeekItems.push(item);
    } else {
      earlierItems.push(item);
    }
  }

  const groups: NotificationGroup[] = [];
  if (todayItems.length > 0) groups.push({ label: "Today", items: todayItems });
  if (thisWeekItems.length > 0) groups.push({ label: "This Week", items: thisWeekItems });
  if (earlierItems.length > 0) groups.push({ label: "Earlier", items: earlierItems });

  return groups;
}
