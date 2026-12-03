import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";

// ============================================================
// Intent Preservation (Guest → Auth → Conversation)
// ============================================================

export interface MessageIntentPayload {
  intent: "message";
  listingId?: string | undefined;
  listingTitle?: string | undefined;
  recipientId: string;
  recipientName: string;
  recipientRole: "landlord" | "agent" | "student";
  returnTo: string;
}

export interface InspectionIntentPayload {
  intent: "inspection";
  listingId: string;
  listingTitle?: string | undefined;
  returnTo: string;
}

export interface BookmarkIntentPayload {
  intent: "bookmark";
  listingId: string;
  listingTitle?: string | undefined;
  returnTo: string;
}

export type AuthIntentPayload =
  | MessageIntentPayload
  | InspectionIntentPayload
  | BookmarkIntentPayload;

const INTENT_KEY = "lodgemate_auth_intent";

export function saveMessageIntent(payload: MessageIntentPayload): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(payload);
  window.sessionStorage.setItem(INTENT_KEY, serialized);
  window.localStorage.setItem("lodgemate_auth_intent_backup", serialized);
  window.localStorage.setItem("lodgemate_pending_return_to", payload.returnTo);
}

export function saveInspectionIntent(payload: InspectionIntentPayload): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(payload);
  window.sessionStorage.setItem(INTENT_KEY, serialized);
  window.localStorage.setItem("lodgemate_auth_intent_backup", serialized);
  window.localStorage.setItem("lodgemate_pending_return_to", payload.returnTo);
}

export function saveBookmarkIntent(payload: BookmarkIntentPayload): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(payload);
  window.sessionStorage.setItem(INTENT_KEY, serialized);
  window.localStorage.setItem("lodgemate_auth_intent_backup", serialized);
  window.localStorage.setItem("lodgemate_pending_return_to", payload.returnTo);
}

export function consumeMessageIntent(): AuthIntentPayload | null {
  if (typeof window === "undefined") return null;
  let raw = window.sessionStorage.getItem(INTENT_KEY);
  if (!raw) {
    raw = window.localStorage.getItem("lodgemate_auth_intent_backup");
    if (raw) {
      window.localStorage.removeItem("lodgemate_auth_intent_backup");
    }
  } else {
    window.sessionStorage.removeItem(INTENT_KEY);
    window.localStorage.removeItem("lodgemate_auth_intent_backup");
  }
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthIntentPayload;
  } catch {
    return null;
  }
}

export function peekMessageIntent(): AuthIntentPayload | null {
  if (typeof window === "undefined") return null;
  const raw =
    window.sessionStorage.getItem(INTENT_KEY) ||
    window.localStorage.getItem("lodgemate_auth_intent_backup");
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthIntentPayload;
  } catch {
    return null;
  }
}

export function getSafeReturnUrl(targetUrl: string | null | undefined): string {
  if (!targetUrl) return "/dashboard";
  const clean = targetUrl.trim();
  if (
    clean.startsWith("/") &&
    !clean.startsWith("//") &&
    !clean.includes("\\") &&
    (clean.startsWith("/listings/") ||
      clean.startsWith("/browse") ||
      clean.startsWith("/messages") ||
      clean.startsWith("/dashboard") ||
      clean.startsWith("/host") ||
      clean.startsWith("/notifications") ||
      clean.startsWith("/profile") ||
      clean.startsWith("/verify-provider") ||
      clean.startsWith("/inspections") ||
      clean.startsWith("/beta-lodges") ||
      clean.startsWith("/contact") ||
      clean.startsWith("/admin"))
  ) {
    return clean;
  }
  return "/dashboard";
}

// ============================================================
// Types
// ============================================================

export interface Conversation {
  id: string;
  listing_id: string | null;
  created_by: string;
  last_message_at: string;
  last_message_snippet: string;
  created_at: string;
  updated_at: string;
  // Resolved client-side attributes
  otherParticipantId?: string;
  otherParticipantName?: string;
  otherParticipantRole?: string;
  listingTitle?: string;
  listingArea?: string;
  listingPrice?: string;
  unreadCount?: number;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  message_type: "text" | "system" | "inspection_prompt";
  metadata: Record<string, unknown>;
  created_at: string;
  recipient_id?: string;
  listing_id?: string | null;
  is_read?: boolean;
}

export function getDirectRoomId(recipientId: string, listingId?: string | null): string {
  return `dm:${recipientId}:${listingId ?? "none"}`;
}

function parseDirectRoomId(roomId: string): { peerId: string; listingId: string | null } | null {
  const [prefix, peerId, rawListingId] = roomId.split(":");
  if (prefix !== "dm" || !peerId) return null;
  return { peerId, listingId: rawListingId && rawListingId !== "none" ? rawListingId : null };
}

// ============================================================
// Mock data for preview / local dev mode
// ============================================================

function isLocalDevPreview(): boolean {
  if (typeof window === "undefined") return false;
  return !isSupabaseConfigured();
}

const MOCK_CONVERSATIONS: Conversation[] = [
  {
    id: "mock-conv-1",
    listing_id: "palmview-selfcon",
    created_by: "mock-student-1",
    last_message_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    last_message_snippet: "Yes, inspection is fine for tomorrow",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    otherParticipantId: "mock-provider-1",
    otherParticipantName: "Mr. Emeka Okonkwo",
    otherParticipantRole: "Landlord",
    listingTitle: "PalmView Self-Con, Ishiagu Gate",
    listingArea: "Ishiagu",
    listingPrice: "₦280,000/year",
    unreadCount: 1,
  },
  {
    id: "mock-conv-2",
    listing_id: null,
    created_by: "mock-student-1",
    last_message_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    last_message_snippet: "Are you in 300L?",
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(),
    updated_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    otherParticipantId: "mock-student-2",
    otherParticipantName: "Chiamaka N.",
    otherParticipantRole: "Student",
    listingTitle: "Shared Bedspace (ABSU)",
    unreadCount: 0,
  },
];

const MOCK_MESSAGES: Record<string, Message[]> = {
  "mock-conv-1": [
    {
      id: "msg-1",
      conversation_id: "mock-conv-1",
      sender_id: "mock-student-1",
      content: "Hello sir, is constant borehole water available?",
      message_type: "text",
      metadata: {},
      created_at: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
    },
    {
      id: "msg-2",
      conversation_id: "mock-conv-1",
      sender_id: "mock-provider-1",
      content:
        "Yes, borehole runs morning and evening. You can schedule an inspection to see it running.",
      message_type: "text",
      metadata: {},
      created_at: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    },
  ],
  "mock-conv-2": [
    {
      id: "msg-3",
      conversation_id: "mock-conv-2",
      sender_id: "mock-student-2",
      content: "Hello! Saw your profile for the shared room. Are you in 300L?",
      message_type: "text",
      metadata: {},
      created_at: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(),
    },
  ],
};

// ============================================================
// React Query Hooks
// ============================================================

export function useConversationsQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ["conversations", userId],
    enabled: !!userId,
    queryFn: async (): Promise<Conversation[]> => {
      if (isLocalDevPreview()) return MOCK_CONVERSATIONS;
      const client = supabase as any;
      const { data: rows, error } = await client
        .from("direct_messages")
        .select("*")
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      if (!rows?.length) return [];

      const peerIds = [...new Set((rows as any[]).map((row) =>
        row.sender_id === userId ? row.recipient_id : row.sender_id,
      ).filter(Boolean))];
      const listingIds = [...new Set((rows as any[]).map((row) => row.listing_id).filter(Boolean))];
      const [profilesResult, listingsResult] = await Promise.all([
        peerIds.length
          ? client.from("profiles").select("id, full_name, provider_type").in("id", peerIds)
          : Promise.resolve({ data: [], error: null }),
        listingIds.length
          ? client.from("listings").select("id, title, area, price, period").in("id", listingIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const profileById = new Map<string, any>((profilesResult.data ?? []).map((profile: any) => [profile.id, profile]));
      const listingById = new Map<string, any>((listingsResult.data ?? []).map((listing: any) => [listing.id, listing]));
      const grouped = new Map<string, { peerId: string; listingId: string | null; messages: any[] }>();

      for (const row of rows as any[]) {
        const peerId = row.sender_id === userId ? row.recipient_id : row.sender_id;
        if (!peerId) continue;
        const id = getDirectRoomId(peerId, row.listing_id);
        const group = grouped.get(id) ?? { peerId, listingId: row.listing_id ?? null, messages: [] };
        group.messages.push(row);
        grouped.set(id, group);
      }

      return [...grouped.entries()].map(([id, group]) => {
        const latest = group.messages[0];
        const profile = profileById.get(group.peerId);
        const listing = group.listingId ? listingById.get(group.listingId) : undefined;
        const providerType = profile?.provider_type?.toLowerCase();
        return {
          id,
          listing_id: group.listingId,
          created_by: latest.sender_id,
          last_message_at: latest.created_at,
          last_message_snippet: latest.body,
          created_at: latest.created_at,
          updated_at: latest.created_at,
          otherParticipantId: group.peerId,
          otherParticipantName: profile?.full_name?.trim() ||
            (latest.sender_id === group.peerId ? latest.sender_name : latest.recipient_name) || "Member",
          otherParticipantRole: providerType === "agent" ? "Agent" : providerType === "landlord" ? "Landlord" : "Student",
          listingTitle: listing?.title,
          listingArea: listing?.area,
          listingPrice: listing
            ? `${new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 }).format(listing.price)}${listing.period ? `/${listing.period.replace(/^per\s+/i, "")}` : ""}`
            : undefined,
          unreadCount: group.messages.filter((message: any) => message.recipient_id === userId && !message.is_read).length,
        } as Conversation;
      }).sort((a, b) => Date.parse(b.last_message_at) - Date.parse(a.last_message_at));
    },
    staleTime: 0,
    refetchOnMount: "always",
    refetchInterval: 5000,
  });
}
export function useLegacyConversationQuery(conversationId: string | undefined, userId: string | undefined) {
  return useQuery({
    queryKey: ["legacy-conversation", conversationId, userId],
    enabled: !!conversationId && !!userId && !conversationId.startsWith("dm:") && !isLocalDevPreview(),
    queryFn: async (): Promise<Conversation | null> => {
      if (!conversationId || !userId || isLocalDevPreview()) return null;
      const client = supabase as any;
      const { data, error } = await client
        .from("direct_messages")
        .select("*")
        .eq("legacy_conversation_id", conversationId)
        .or(`sender_id.eq.${userId},recipient_id.eq.${userId}`)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const peerId = data.sender_id === userId ? data.recipient_id : data.sender_id;
      const roomId = getDirectRoomId(peerId, data.listing_id);
      const [{ data: profile }, { data: listing }] = await Promise.all([
        client.from("profiles").select("full_name, provider_type").eq("id", peerId).maybeSingle(),
        data.listing_id
          ? client.from("listings").select("id, title, area, price, period").eq("id", data.listing_id).maybeSingle()
          : Promise.resolve({ data: null }),
      ]);
      return {
        id: roomId,
        listing_id: data.listing_id,
        created_by: data.sender_id,
        last_message_at: data.created_at,
        last_message_snippet: data.body,
        created_at: data.created_at,
        updated_at: data.created_at,
        otherParticipantId: peerId,
        otherParticipantName: profile?.full_name?.trim() || (data.sender_id === peerId ? data.sender_name : data.recipient_name),
        otherParticipantRole: profile?.provider_type === "agent" ? "Agent" : profile?.provider_type === "landlord" ? "Landlord" : "Student",
        listingTitle: listing?.title,
        listingArea: listing?.area,
      };
    },
  });
}

export function useMessagesQuery(conversationId: string | null, userId?: string) {
  return useQuery({
    queryKey: ["messages", conversationId],
    enabled: !!conversationId && !!userId,
    queryFn: async (): Promise<Message[]> => {
      if (!conversationId || !userId) return [];
      if (isLocalDevPreview()) {
        return MOCK_MESSAGES[conversationId] ?? [];
      }

      const room = parseDirectRoomId(conversationId);
      if (!room) return [];
      const client = supabase as any;
      let request = client
        .from("direct_messages")
        .select("*")
        .or(`and(sender_id.eq.${userId},recipient_id.eq.${room.peerId}),and(sender_id.eq.${room.peerId},recipient_id.eq.${userId})`);
      request = room.listingId
        ? request.eq("listing_id", room.listingId)
        : request.is("listing_id", null);
      const { data, error } = await request.order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((row: any) => ({
        id: row.id,
        conversation_id: conversationId,
        sender_id: row.sender_id,
        recipient_id: row.recipient_id,
        listing_id: row.listing_id,
        content: row.body,
        message_type: "text",
        metadata: {},
        created_at: row.created_at,
        is_read: row.is_read,
      } as Message));
    },
    staleTime: 0,
    refetchInterval: 5000,
  });
}

export function useUnreadCountQuery(userId: string | undefined) {
  return useQuery({
    queryKey: ["unread-count", userId],
    enabled: !!userId,
    queryFn: async (): Promise<number> => {
      if (!userId) return 0;
      if (isLocalDevPreview()) {
        return MOCK_CONVERSATIONS.reduce((acc, c) => acc + (c.unreadCount ?? 0), 0);
      }
      const client = supabase as any;
      const { count, error } = await client
        .from("direct_messages")
        .select("id", { count: "exact", head: true })
        .eq("recipient_id", userId)
        .eq("is_read", false);
      if (error) throw error;
      return count ?? 0;
    },
    refetchInterval: 15000,
    staleTime: 10000,
  });
}

export function useSendMessageMutation(conversationId: string | null) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      content,
      senderId,
      recipientId,
      recipientName,
      listingId,
    }: {
      content: string;
      senderId: string;
      recipientId?: string;
      recipientName?: string;
      listingId?: string | null;
    }): Promise<string> => {
      if (!content.trim()) throw new Error("Write a message before sending");

      if (isLocalDevPreview()) {
        const room = conversationId ? parseDirectRoomId(conversationId) : null;
        const targetConversationId = conversationId ??
          (recipientId ? getDirectRoomId(recipientId, listingId) : "mock-conv-1");
        const newMsg: Message = {
          id: `msg-${Date.now()}`,
          conversation_id: targetConversationId,
          sender_id: senderId,
          recipient_id: recipientId ?? room?.peerId,
          listing_id: listingId ?? room?.listingId,
          content: content.trim(),
          message_type: "text",
          metadata: {},
          created_at: new Date().toISOString(),
        };
        if (!MOCK_MESSAGES[targetConversationId]) {
          MOCK_MESSAGES[targetConversationId] = [];
        }
        MOCK_MESSAGES[targetConversationId]!.push(newMsg);
        await new Promise((r) => setTimeout(r, 200));
        return targetConversationId;
      }

      const client = supabase as any;
      const room = conversationId ? parseDirectRoomId(conversationId) : null;
      const targetRecipientId = recipientId ?? room?.peerId;
      const targetListingId = listingId ?? room?.listingId ?? null;
      if (!targetRecipientId) throw new Error("Choose someone to message first");
      const { error } = await client.rpc("send_direct_message", {
        _recipient_id: targetRecipientId,
        _listing_id: targetListingId,
        _recipient_name: recipientName || "Member",
        _body: content.trim(),
      });
      if (error) throw error;
      return getDirectRoomId(targetRecipientId, targetListingId);
    },
    onSuccess: (createdConversationId) => {
      qc.invalidateQueries({ queryKey: ["messages", createdConversationId] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["unread-count"] });
    },
  });
}

/** Resolve a saved message intent after authentication and open its conversation. */
export async function openMessageIntent(
  intent: AuthIntentPayload,
  navigate: (options: any) => unknown,
): Promise<boolean> {
  if (intent.intent !== "message") return false;
  // Keep a new thread local until its first message is committed. This avoids
  // filling the inbox with empty conversations when someone taps Message and leaves.
  await navigate({
    to: "/messages",
    search: {
      recipient_id: intent.recipientId,
      recipient_name: intent.recipientName,
      recipient_role: intent.recipientRole,
      listing_id: intent.listingId,
      listing_title: intent.listingTitle,
    },
  });
  return true;
}

export function useMarkConversationRead(conversationId: string | null, userId: string | undefined) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (!conversationId || !userId || isLocalDevPreview()) return;
      const room = parseDirectRoomId(conversationId);
      if (!room) return;
      const client = supabase as any;
      let request = client
        .from("direct_messages")
        .update({ is_read: true })
        .eq("recipient_id", userId)
        .eq("sender_id", room.peerId)
        .eq("is_read", false);
      request = room.listingId
        ? request.eq("listing_id", room.listingId)
        : request.is("listing_id", null);
      const { error } = await request;
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["conversations", userId] });
      qc.invalidateQueries({ queryKey: ["unread-count", userId] });
    },
  });
}
