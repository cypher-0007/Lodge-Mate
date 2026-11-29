DROP POLICY IF EXISTS lodge_profiles_insert_provider ON public.lodge_profiles;
CREATE POLICY lodge_profiles_insert_provider ON public.lodge_profiles
  FOR INSERT TO authenticated
  WITH CHECK (
    auth.uid() = owner_id
    AND (
      public.has_role(auth.uid(), 'admin')
      OR (
        public.has_role(auth.uid(), 'landlord')
        AND status = 'pending'
        AND EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = auth.uid()
            AND p.provider_type = 'landlord'
            AND p.verified = true
        )
      )
    )
  );