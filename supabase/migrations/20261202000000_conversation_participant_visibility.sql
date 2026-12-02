-- Let a conversation member see the other participant IDs in their own threads.
-- The inbox uses these IDs to load the other participant's public profile.
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'conversation_participants'
      AND policyname = 'participants_same_conversation_select'
  ) THEN
    CREATE POLICY "participants_same_conversation_select"
      ON public.conversation_participants
      FOR SELECT
      USING (public.is_conversation_participant(conversation_id, auth.uid()));
  END IF;
END $$;
