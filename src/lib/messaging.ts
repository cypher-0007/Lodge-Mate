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

      try {
        const client = supabase as any;
        const { data: participantRows, error: pErr } = await client
          .from("conversation_participants")
          .select("conversation_id, last_read_at")
          .eq("user_id", userId!)
          .eq("archived", false);

        if (pErr) throw pErr;
        if (!participantRows || participantRows.length === 0) return [];

        const convIds = participantRows.map((p: any) => p.conversation_id);

        const { data: convRows, error: cErr } = await client
          .from("conversations")
          .select("*")
          .in("id", convIds)
          .order("last_message_at", { ascending: false });

        if (cErr) throw cErr;
        if (!convRows) return [];

        const [otherParticipantResult, messagesResult] = await Promise.all([
          client
            .from("conversation_participants")
            .select("conversation_id, user_id")
            .in("conversation_id", convIds)
            .neq("user_id", userId!),
          client
            .from("messages")
            .select("conversation_id, sender_id, created_at")
            .in("conversation_id", convIds)
            .neq("sender_id", userId!),
        ]);

        const otherParticipants = otherParticipantResult.error
          ? []
          : (otherParticipantResult.data ?? []);
        const otherUserIds = [...new Set(otherParticipants.map((p: any) => p.user_id))];
        const listingIds = [...new Set(
          convRows.map((conversation: any) => conversation.listing_id).filter(Boolean),
        )];

        const [profilesResult, listingsResult] = await Promise.all([
          otherUserIds.length
            ? client.from("profiles").select("id, full_name, provider_type").in("id", otherUserIds)
            : Promise.resolve({ data: [], error: null }),
          listingIds.length
            ? client.from("listings").select("id, title, area, price, period").in("id", listingIds)
            : Promise.resolve({ data: [], error: null }),
        ]);

        const profileById = new Map<string, any>(
          (profilesResult.data ?? []).map((profile: any) => [profile.id, profile]),
        );
        const listingById = new Map<string, any>(
          (listingsResult.data ?? []).map((listing: any) => [listing.id, listing]),
        );
        const participantByConversation = new Map<string, any>(
          otherParticipants.map((participant: any) => [participant.conversation_id, participant]),
        );
        const lastReadByConversation = new Map<string, number>(
          participantRows.map((participant: any) => [
            participant.conversation_id,
            new Date(participant.last_read_at).getTime(),
          ]),
        );
        const unreadByConversation = new Map<string, number>();

        if (!messagesResult.error) {
          for (const message of messagesResult.data ?? []) {
            const lastReadAt = lastReadByConversation.get(message.conversation_id) ?? 0;
            if (new Date(message.created_at).getTime() > lastReadAt) {
              unreadByConversation.set(
                message.conversation_id,
                (unreadByConversation.get(message.conversation_id) ?? 0) + 1,
              );
            }
          }
        }

        return (convRows as any[]).map((conversation) => {
          const otherParticipant = participantByConversation.get(conversation.id);
          const profile = otherParticipant
            ? profileById.get(otherParticipant.user_id)
            : undefined;
          const listing = conversation.listing_id
            ? listingById.get(conversation.listing_id)
            : undefined;
          const providerType = profile?.provider_type?.toLowerCase();

          return {
            ...conversation,
            otherParticipantId: otherParticipant?.user_id,
            otherParticipantName: profile?.full_name?.trim() || undefined,
            otherParticipantRole: providerType
              ? providerType === "landlord" ? "Landlord" : providerType === "agent" ? "Agent" : providerType
              : "Student",
            listingTitle: listing?.title,
            listingArea: listing?.area,
            listingPrice: listing
              ? `${new Intl.NumberFormat("en-NG", {
                  style: "currency",
                  currency: "NGN",
                  maximumFractionDigits: 0,
                }).format(listing.price)}${listing.period ? `/${listing.period.replace(/^per\s+/i, "")}` : ""}`
              : undefined,
            unreadCount: unreadByConversation.get(conversation.id) ?? 0,
          } as Conversation;
        });
      } catch (error) {
        throw error;
      }
    },
    // Conversation creation happens on another route; always refresh the inbox on entry.
    staleTime: 0,
    refetchOnMount: "always",
  });
}

export function useMessagesQuery(conversationId: string | null) {
  return useQuery({
    queryKey: ["messages", conversationId],
    enabled: !!conversationId && !conversationId.startsWith("pending:"),
    queryFn: async (): Promise<Message[]> => {
      if (!conversationId || conversationId.startsWith("pending:")) return [];
      if (isLocalDevPreview()) {
        return MOCK_MESSAGES[conversationId] ?? [];
      }

      try {
        const client = supabase as any;
        const { data, error } = await client
          .from("messages")
          .select("*")
          .eq("conversation_id", conversationId)
          .order("created_at", { ascending: true });

        if (error) throw error;
        if (!data) return [];
        return data as Message[];
      } catch (error) {
        throw error;
      }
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

      try {
        const client = supabase as any;
        const { data, error } = await client.rpc("get_total_unread_messages_count");
        if (error) return 0;
        return Number(data ?? 0);
      } catch {
        return 0;
      }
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
      listingId,
    }: {
      content: string;
      senderId: string;
      recipientId?: string;
      listingId?: string | null;
    }): Promise<string> => {
      if (!content.trim()) throw new Error("Write a message before sending");

      if (isLocalDevPreview()) {
        const targetConversationId = conversationId ?? "mock-conv-1";
        const newMsg: Message = {
          id: `msg-${Date.now()}`,
          conversation_id: targetConversationId,
          sender_id: senderId,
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
      if (!conversationId) {
        if (!recipientId) throw new Error("Choose someone to message first");
        const { data, error } = await client.rpc("send_message_to_user", {
          _recipient_id: recipientId,
          _listing_id: listingId ?? null,
          _content: content.trim(),
        });
        if (error) throw error;
        return data as string;
      }

      const { error } = await client.from("messages").insert({
        conversation_id: conversationId,
        sender_id: senderId,
        content: content.trim(),
        message_type: "text",
        metadata: {},
      });
      if (error) throw error;
      return conversationId;
    },
    onSuccess: (createdConversationId) => {
      qc.invalidateQueries({ queryKey: ["messages", createdConversationId] });
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["unread-count"] });
    },
  });
}

export async function getOrCreateConversation(
  recipientId: string,
  listingId?: string | null
): Promise<string> {
  if (isLocalDevPreview()) {
    return "mock-conv-1";
  }

  const client = supabase as any;
  const { data, error } = await client.rpc("get_or_create_conversation", {
    _recipient_id: recipientId,
    _listing_id: listingId ?? null,
  });

  if (error) throw error;
  return data as string;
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
      try {
        const client = supabase as any;
        await client
          .from("conversation_participants")
          .update({ last_read_at: new Date().toISOString() })
          .eq("conversation_id", conversationId)
          .eq("user_id", userId);
      } catch {
        // silent fail on mark-read
      }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["conversations", userId] });
      qc.invalidateQueries({ queryKey: ["unread-count", userId] });
    },
  });
}
