import { appendLocalNotification } from "@/lib/notifications-service";
import { showNotificationToast } from "@/components/notification-toast";
import type { AppNotification } from "@/types/notifications";

/**
 * Event Integration Interface for LodgeMate Notification Pipeline
 *
 * NOTE FOR BACKEND/SUPABASE INTEGRATION:
 * When the backend Supabase database tables, database triggers, and realtime
 * subscriptions are implemented by the backend team, these event dispatchers
 * represent the exact contract payloads sent over Postgres CDC / Realtime channels.
 */

export interface InspectionEventPayload {
  inspectionId: string;
  recipientId: string;
  listingTitle: string;
  status: "pending" | "confirmed" | "declined";
  preferredDate?: string | null;
  isHostRecipient: boolean;
}

export function dispatchInspectionEvent(payload: InspectionEventPayload): void {
  const dateFormatted = payload.preferredDate
    ? new Date(`${payload.preferredDate}T00:00:00`).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : "Flexible date";

  let title = "Inspection update";
  let body = `${payload.listingTitle} · ${dateFormatted}`;
  const href = payload.isHostRecipient ? "/host" : "/inspections";

  if (payload.isHostRecipient) {
    if (payload.status === "pending") {
      title = "New student inspection request";
      body = `A student requested to view "${payload.listingTitle}" on ${dateFormatted}.`;
    } else if (payload.status === "confirmed") {
      title = "Inspection confirmed";
      body = `Inspection for "${payload.listingTitle}" is scheduled for ${dateFormatted}.`;
    } else if (payload.status === "declined") {
      title = "Inspection declined";
      body = `You declined the inspection request for "${payload.listingTitle}".`;
    }
  } else {
    if (payload.status === "pending") {
      title = "Inspection request submitted";
      body = `Your request to view "${payload.listingTitle}" was sent to the host.`;
    } else if (payload.status === "confirmed") {
      title = "Inspection visit confirmed!";
      body = `The host confirmed your visit for "${payload.listingTitle}" on ${dateFormatted}.`;
    } else if (payload.status === "declined") {
      title = "Inspection request declined";
      body = `The host declined your inspection request for "${payload.listingTitle}".`;
    }
  }

  const notification: AppNotification = {
    id: `inspection:${payload.inspectionId}:${payload.status}:${Date.now()}`,
    recipient_id: payload.recipientId,
    category: "inspection",
    title,
    body,
    href,
    is_read: false,
    created_at: new Date().toISOString(),
    status: payload.status,
    metadata: {
      inspection_id: payload.inspectionId,
      listing_title: payload.listingTitle,
      status: payload.status,
    },
  };

  appendLocalNotification(notification);
  showNotificationToast(notification);
}

export interface MessageEventPayload {
  conversationId: string;
  recipientId: string;
  senderName: string;
  content: string;
}

export function dispatchMessageEvent(payload: MessageEventPayload): void {
  const notification: AppNotification = {
    id: `message:${payload.conversationId}:${Date.now()}`,
    recipient_id: payload.recipientId,
    category: "message",
    title: `New message from ${payload.senderName}`,
    body: payload.content.length > 80 ? `${payload.content.slice(0, 80)}…` : payload.content,
    href: `/messages?c=${payload.conversationId}`,
    is_read: false,
    created_at: new Date().toISOString(),
    metadata: {
      conversation_id: payload.conversationId,
      sender_name: payload.senderName,
    },
  };

  appendLocalNotification(notification);
  showNotificationToast(notification);
}

export interface ListingModerationEventPayload {
  listingId: string;
  recipientId: string;
  listingTitle: string;
  status: "approved" | "rejected" | "removed" | "pending";
  reviewNotes?: string;
}

export function dispatchListingModerationEvent(payload: ListingModerationEventPayload): void {
  let title = "Listing review update";
  let body = payload.listingTitle;

  if (payload.status === "approved") {
    title = "Listing approved & published";
    body = `"${payload.listingTitle}" was approved and is now visible to campus students.`;
  } else if (payload.status === "rejected") {
    title = "Listing changes requested";
    body = payload.reviewNotes || `"${payload.listingTitle}" requires adjustments before it can be published.`;
  } else if (payload.status === "removed") {
    title = "Listing removed";
    body = `"${payload.listingTitle}" was marked as occupied / taken off market.`;
  }

  const notification: AppNotification = {
    id: `listing_moderation:${payload.listingId}:${payload.status}:${Date.now()}`,
    recipient_id: payload.recipientId,
    category: "listing_moderation",
    title,
    body,
    href: "/host",
    is_read: false,
    created_at: new Date().toISOString(),
    status: payload.status,
    metadata: {
      listing_id: payload.listingId,
      status: payload.status,
    },
  };

  appendLocalNotification(notification);
  showNotificationToast(notification);
}

export type VerificationEventStatus =
  | "approved"
  | "rejected"
  | "more_info_required"
  | "updated";

export type VerificationAccountType = "student" | "landlord" | "agent" | "admin";

/**
 * Event contract for account verification notifications.
 *
 * Used across Students, Landlords, and Independent Agents when an administrator
 * approves, rejects, requests additional information, or updates verification status.
 *
 * @example
 * // Approval:
 * dispatchVerificationEvent({
 *   recipientId: "user-uuid",
 *   status: "approved",
 *   accountType: "landlord",
 *   destination: "/profile",
 * });
 *
 * // Rejection with admin notes:
 * dispatchVerificationEvent({
 *   recipientId: "user-uuid",
 *   status: "rejected",
 *   adminFeedback: "Utility bill address does not match property deed.",
 *   accountType: "agent",
 *   destination: "/profile",
 * });
 *
 * // Additional info requested:
 * dispatchVerificationEvent({
 *   recipientId: "user-uuid",
 *   status: "more_info_required",
 *   adminFeedback: "Please upload a clearer copy of your institutional student ID.",
 *   accountType: "student",
 *   destination: "/profile",
 * });
 */
export interface VerificationEventPayload {
  /** The target user's UUID (account owner receiving the notification) */
  recipientId: string;
  /** Verification transition status */
  status?: VerificationEventStatus;
  /** Backwards compatibility boolean */
  verified?: boolean;
  /** Optional review remarks or rejection rationale from administrator */
  adminFeedback?: string | null;
  /** Backwards-compatibility alias for adminFeedback */
  notes?: string | null;
  /** Role of the account owner */
  accountType?: VerificationAccountType;
  /** Navigation target when notification is clicked (defaults to /profile) */
  destination?: string;
}

export function dispatchVerificationEvent(payload: VerificationEventPayload): void {
  let resolvedStatus: VerificationEventStatus = "updated";
  if (payload.status) {
    resolvedStatus = payload.status;
  } else if (payload.verified !== undefined) {
    resolvedStatus = payload.verified ? "approved" : "rejected";
  }

  const feedback = (payload.adminFeedback ?? payload.notes)?.trim() || null;
  const href = payload.destination || "/profile";

  let title = "Verification Status Updated";
  let body = "Your account verification status has been updated. Visit your profile to view current requirements.";

  switch (resolvedStatus) {
    case "approved":
      title = "Account Verified!";
      body = feedback
        ? `Your LodgeMate account has been successfully verified. ${feedback}`
        : "Your LodgeMate account has been successfully verified.";
      break;

    case "rejected":
      title = "Verification Requires Attention";
      body = feedback
        ? `Your account verification was not approved: ${feedback}. Please review the feedback and submit the required information again.`
        : "Your account verification was not approved. Please review the feedback and submit the required information again.";
      break;

    case "more_info_required":
      title = "Additional Information Required";
      body = feedback
        ? `Please provide the additional information or documents required to complete your account verification: ${feedback}`
        : "Please provide the additional information or documents required to complete your account verification.";
      break;

    case "updated":
    default:
      title = "Verification Status Updated";
      body = feedback
        ? `Your account verification status has been updated: ${feedback}`
        : "Your account verification status has been updated. Visit your profile to view current requirements.";
      break;
  }

  const notification: AppNotification = {
    // Explicit ID format distinguishing account verification from listing moderation
    id: `verification:account:${payload.recipientId}:${resolvedStatus}:${Date.now()}`,
    recipient_id: payload.recipientId,
    category: "verification",
    title,
    body,
    href,
    is_read: false,
    created_at: new Date().toISOString(),
    status: resolvedStatus,
    target_roles: payload.accountType ? [payload.accountType] : ["all"],
    metadata: {
      recipient_id: payload.recipientId,
      verification_status: resolvedStatus,
      admin_feedback: feedback,
      account_type: payload.accountType ?? "student",
      verification_type: "account_verification",
    },
  };

  appendLocalNotification(notification);
  showNotificationToast(notification);
}

export interface BetaPassEventPayload {
  recipientId: string;
  passStatus: "activated" | "expiring_soon" | "expired";
  expiresAt?: string;
}

export function dispatchBetaPassEvent(payload: BetaPassEventPayload): void {
  let title = "Beta Lodges Pass update";
  let body = "Manage your premium campus lodge viewing access.";

  if (payload.passStatus === "activated") {
    title = "Beta Lodges Pass activated!";
    body = "You now have direct provider contact access, private video walkthroughs, and verified inspection reports.";
  } else if (payload.passStatus === "expiring_soon") {
    title = "Beta Lodges Pass expiring soon";
    body = `Your Beta Pass access expires ${payload.expiresAt ? new Date(payload.expiresAt).toLocaleDateString() : "in 3 days"}.`;
  } else if (payload.passStatus === "expired") {
    title = "Beta Lodges Pass expired";
    body = "Renew your Beta Pass to continue contacting hosts and viewing premium accommodation.";
  }

  const notification: AppNotification = {
    id: `beta_pass:${payload.recipientId}:${payload.passStatus}:${Date.now()}`,
    recipient_id: payload.recipientId,
    category: "beta_pass",
    title,
    body,
    href: "/beta-lodges",
    is_read: false,
    created_at: new Date().toISOString(),
    metadata: {
      pass_status: payload.passStatus,
      expires_at: payload.expiresAt,
    },
  };

  appendLocalNotification(notification);
  showNotificationToast(notification);
}
