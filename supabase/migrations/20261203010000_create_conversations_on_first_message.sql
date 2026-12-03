-- Start a conversation and send its first message in one transaction.
-- A failed first message leaves no empty conversation behind.
CREATE OR REPLACE FUNCTION public.send_message_to_user(
  _recipient_id uuid,
  _listing_id uuid DEFAULT NULL,
  _content text DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _sender_id uuid := auth.uid();
  _conversation_id uuid;
BEGIN
  IF _sender_id IS NULL THEN
    RAISE EXCEPTION 'Sign in to send a message';
  END IF;
  IF _content IS NULL OR char_length(trim(_content)) = 0 OR char_length(_content) > 3000 THEN
    RAISE EXCEPTION 'Messages must contain 1 to 3000 characters';
  END IF;

  _conversation_id := public.get_or_create_conversation(_recipient_id, _listing_id);

  INSERT INTO public.messages (
    conversation_id,
    sender_id,
    content,
    message_type,
    metadata
  ) VALUES (
    _conversation_id,
    _sender_id,
    trim(_content),
    'text',
    '{}'::jsonb
  );

  RETURN _conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.send_message_to_user(uuid, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_message_to_user(uuid, uuid, text) TO authenticated;
