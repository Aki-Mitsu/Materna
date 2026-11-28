-- Materna: Security hardening for RLS UPDATE policies and signup trigger
-- Safe to re-run (idempotent).

-- 1. Enforce WITH CHECK on UPDATE policies to prevent ownership reassignment
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own mood logs" ON public.maternal_mood_logs;
CREATE POLICY "Users can update their own mood logs"
  ON public.maternal_mood_logs FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- 2. Harden handle_new_user() against malformed baby_birth_date metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  raw_birth_date TEXT;
  parsed_birth_date DATE := CURRENT_DATE;
BEGIN
  raw_birth_date := NEW.raw_user_meta_data->>'baby_birth_date';

  IF raw_birth_date IS NOT NULL AND raw_birth_date ~ '^\d{4}-\d{2}-\d{2}$' THEN
    BEGIN
      parsed_birth_date := raw_birth_date::DATE;
    EXCEPTION WHEN others THEN
      parsed_birth_date := CURRENT_DATE;
    END;
  END IF;

  INSERT INTO public.profiles (id, full_name, baby_name, baby_birth_date)
  VALUES (
    NEW.id,
    COALESCE(
      NULLIF(split_part(COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', ''), ' ', 1), ''),
      'Mama'
    ),
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'baby_name', ''), 'Baby'),
    parsed_birth_date
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;
