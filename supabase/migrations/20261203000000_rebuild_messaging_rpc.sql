-- Keep existing conversations and messages while making thread creation
-- deterministic under concurrent clicks and private to signed-in users.
CREATE OR REPLACE FUNCTION public.get_or_create_conversation(
  _recipient_id uuid,
  _listing_id uuid DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _sender_id uuid := auth.uid();
  _conversation_id uuid;
  _pair_key text;
BEGIN
  IF _sender_id IS NULL THEN
    RAISE EXCEPTION 'Sign in to start a conversation';
  END IF;
  IF _recipient_id IS NULL OR _sender_id = _recipient_id THEN
    RAISE EXCEPTION 'Choose another user to message';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = _recipient_id) THEN
    RAISE EXCEPTION 'This user is no longer available';
  END IF;
  IF _listing_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.listings
    WHERE id = _listing_id AND owner_id = _recipient_id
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

  -- A transaction lock prevents two rapid clicks from creating two threads.
  _pair_key := LEAST(_sender_id::text, _recipient_id::text) || ':' ||
    GREATEST(_sender_id::text, _recipient_id::text) || ':' ||
    COALESCE(_listing_id::text, 'no-listing');
  PERFORM pg_advisory_xact_lock(hashtextextended(_pair_key, 0));

  SELECT c.id INTO _conversation_id
  FROM public.conversations c
  WHERE c.listing_id IS NOT DISTINCT FROM _listing_id
    AND EXISTS (
      SELECT 1 FROM public.conversation_participants cp
      WHERE cp.conversation_id = c.id AND cp.user_id = _sender_id
    )
    AND EXISTS (
      SELECT 1 FROM public.conversation_participants cp
      WHERE cp.conversation_id = c.id AND cp.user_id = _recipient_id
    )
    AND 2 = (
      SELECT COUNT(*) FROM public.conversation_participants cp
      WHERE cp.conversation_id = c.id
    )
  ORDER BY c.created_at ASC
  LIMIT 1;

  IF _conversation_id IS NOT NULL THEN
    RETURN _conversation_id;
  END IF;

  INSERT INTO public.conversations (listing_id, created_by)
  VALUES (_listing_id, _sender_id)
  RETURNING id INTO _conversation_id;

  INSERT INTO public.conversation_participants (conversation_id, user_id)
  VALUES (_conversation_id, _sender_id), (_conversation_id, _recipient_id);

  RETURN _conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_or_create_conversation(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_or_create_conversation(uuid, uuid) TO authenticated;
