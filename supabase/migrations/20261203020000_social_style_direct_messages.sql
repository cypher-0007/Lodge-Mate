-- Use one row per direct message; inbox rooms are grouped by the other user
-- and optional listing context. Existing conversations are copied forward.
CREATE TABLE IF NOT EXISTS public.direct_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_message_id uuid UNIQUE,
  legacy_conversation_id uuid,
  sender_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.listings(id) ON DELETE SET NULL,
  sender_name text NOT NULL DEFAULT 'LodgeMate member',
  recipient_name text NOT NULL DEFAULT 'Member',
  body text NOT NULL CHECK (char_length(trim(body)) BETWEEN 1 AND 3000),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT direct_messages_no_self_message CHECK (sender_id <> recipient_id)
);

CREATE INDEX IF NOT EXISTS direct_messages_sender_date_idx
  ON public.direct_messages (sender_id, created_at DESC);
CREATE INDEX IF NOT EXISTS direct_messages_recipient_date_idx
  ON public.direct_messages (recipient_id, created_at DESC);
CREATE INDEX IF NOT EXISTS direct_messages_listing_idx
  ON public.direct_messages (listing_id, created_at DESC);
CREATE INDEX IF NOT EXISTS direct_messages_legacy_conversation_idx
  ON public.direct_messages (legacy_conversation_id);

ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.direct_messages TO authenticated;
GRANT UPDATE (is_read) ON public.direct_messages TO authenticated;
GRANT ALL ON public.direct_messages TO service_role;

DROP POLICY IF EXISTS direct_messages_select_participant ON public.direct_messages;
CREATE POLICY direct_messages_select_participant
  ON public.direct_messages FOR SELECT TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = recipient_id);

DROP POLICY IF EXISTS direct_messages_update_recipient_read ON public.direct_messages;
CREATE POLICY direct_messages_update_recipient_read
  ON public.direct_messages FOR UPDATE TO authenticated
  USING (auth.uid() = recipient_id)
  WITH CHECK (auth.uid() = recipient_id);

CREATE OR REPLACE FUNCTION public.send_direct_message(
  _recipient_id uuid,
  _listing_id uuid,
  _recipient_name text,
  _body text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _sender_id uuid := auth.uid();
  _message_id uuid;
  _sender_name text;
  _safe_recipient_name text;
BEGIN
  IF _sender_id IS NULL THEN
    RAISE EXCEPTION 'Sign in to send a message';
  END IF;
  IF _recipient_id IS NULL OR _sender_id = _recipient_id THEN
    RAISE EXCEPTION 'Choose another user to message';
  END IF;
  IF _body IS NULL OR char_length(trim(_body)) = 0 OR char_length(_body) > 3000 THEN
    RAISE EXCEPTION 'Messages must contain 1 to 3000 characters';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _recipient_id) THEN
    RAISE EXCEPTION 'This user is no longer available';
  END IF;
  IF _listing_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.listings
    WHERE id = _listing_id AND owner_id IN (_sender_id, _recipient_id)
  ) THEN
    RAISE EXCEPTION 'This listing is not available for messaging';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.user_blocks
    WHERE (blocker_id = _sender_id AND blocked_id = _recipient_id)
       OR (blocker_id = _recipient_id AND blocked_id = _sender_id)
  ) THEN
    RAISE EXCEPTION 'Messaging is unavailable between these users';
  END IF;

  SELECT NULLIF(trim(full_name), '') INTO _sender_name
  FROM public.profiles WHERE id = _sender_id;
  SELECT NULLIF(trim(full_name), '') INTO _safe_recipient_name
  FROM public.profiles WHERE id = _recipient_id;

  INSERT INTO public.direct_messages (
    sender_id, recipient_id, listing_id, sender_name, recipient_name, body
  ) VALUES (
    _sender_id, _recipient_id, _listing_id,
    COALESCE(_sender_name, 'LodgeMate member'),
    COALESCE(_safe_recipient_name, NULLIF(trim(_recipient_name), ''), 'Member'),
    trim(_body)
  ) RETURNING id INTO _message_id;

  RETURN _message_id;
END;
$$;

REVOKE ALL ON FUNCTION public.send_direct_message(uuid, uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_direct_message(uuid, uuid, text, text) TO authenticated;

-- Preserve message history from the previous conversation/participant schema.
INSERT INTO public.direct_messages (
  legacy_message_id, legacy_conversation_id, sender_id, recipient_id, listing_id,
  sender_name, recipient_name, body, is_read, created_at
)
SELECT
  m.id,
  c.id,
  m.sender_id,
  peer.user_id,
  c.listing_id,
  COALESCE(NULLIF(trim(sender_profile.full_name), ''), 'LodgeMate member'),
  COALESCE(NULLIF(trim(recipient_profile.full_name), ''), 'Member'),
  m.content,
  COALESCE(m.created_at <= recipient_participant.last_read_at, false),
  m.created_at
FROM public.messages m
JOIN public.conversations c ON c.id = m.conversation_id
JOIN LATERAL (
  SELECT cp.user_id
  FROM public.conversation_participants cp
  WHERE cp.conversation_id = m.conversation_id
    AND cp.user_id <> m.sender_id
  ORDER BY cp.created_at ASC
  LIMIT 1
) peer ON true
JOIN public.conversation_participants recipient_participant
  ON recipient_participant.conversation_id = m.conversation_id
 AND recipient_participant.user_id = peer.user_id
LEFT JOIN public.profiles sender_profile ON sender_profile.id = m.sender_id
LEFT JOIN public.profiles recipient_profile ON recipient_profile.id = peer.user_id
WHERE (SELECT count(*) FROM public.conversation_participants cp WHERE cp.conversation_id = m.conversation_id) = 2
  AND char_length(trim(m.content)) BETWEEN 1 AND 3000
ON CONFLICT (legacy_message_id) DO NOTHING;

DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
