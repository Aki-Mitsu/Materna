-- =============================================================================
-- Materna Demo Account Seed Script (Idempotent)
-- =============================================================================
-- Usage:
--   1. Create your demo user in Supabase Auth (or sign up in the app) using the
--      email below (default: demo@materna.app).
--   2. Replace 'demo@materna.app' with your demo account's email if different.
--   3. Run this script in the Supabase SQL Editor. Safe to re-run before demos.
-- =============================================================================

DO $$
DECLARE
  v_demo_email TEXT := 'arisenz.511@gmail.com';
  v_user_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = v_demo_email
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Demo user (%) not found in auth.users. Sign up or create this user in Supabase Authentication first.', v_demo_email;
  END IF;

  -- 1. Update Demo Profile (Baby Luna, ~24 weeks / 6 months old)
  INSERT INTO public.profiles (
    id,
    full_name,
    baby_name,
    baby_birth_date,
    primary_focus,
    completed_milestones,
    favorite_tracks,
    nap_target,
    baby_weight_lbs,
    baby_length_in,
    last_wake_at,
    baby_sleeping_since,
    onboarded,
    updated_at
  )
  VALUES (
    v_user_id,
    'Sarah',
    'Luna',
    (CURRENT_DATE - INTERVAL '168 days')::DATE,
    ARRAY['Wake Windows & Sleep', 'Nursing & Milk Supply', 'Pelvic Floor Recovery']::TEXT[],
    ARRAY['w-21', 'w-22', 'w-23']::TEXT[],
    ARRAY['t-1', 't-4']::TEXT[],
    3,
    16.4,
    26.2,
    NOW() - INTERVAL '1 hour 15 minutes',
    NULL,
    TRUE,
    NOW()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    baby_name = EXCLUDED.baby_name,
    baby_birth_date = EXCLUDED.baby_birth_date,
    primary_focus = EXCLUDED.primary_focus,
    completed_milestones = EXCLUDED.completed_milestones,
    favorite_tracks = EXCLUDED.favorite_tracks,
    nap_target = EXCLUDED.nap_target,
    baby_weight_lbs = EXCLUDED.baby_weight_lbs,
    baby_length_in = EXCLUDED.baby_length_in,
    last_wake_at = EXCLUDED.last_wake_at,
    baby_sleeping_since = NULL,
    onboarded = TRUE,
    updated_at = NOW();

  -- 2. Clear existing demo records for a clean, repeatable reset
  DELETE FROM public.baby_logs WHERE user_id = v_user_id;
  DELETE FROM public.maternal_mood_logs WHERE user_id = v_user_id;
  DELETE FROM public.maternal_recovery_logs WHERE user_id = v_user_id;
  DELETE FROM public.growth_measurements WHERE user_id = v_user_id;

  -- 3. Seed Baby Logs (Today + previous 2 days so Adaptive Nap Predictor calibrates)
  INSERT INTO public.baby_logs (user_id, log_type, details, timestamp)
  VALUES
    -- Today's logs
    (v_user_id, 'feed',   '{"side": "left", "duration_mins": 18}'::jsonb,                          NOW() - INTERVAL '45 minutes'),
    (v_user_id, 'diaper', '{"type": "wet"}'::jsonb,                                                NOW() - INTERVAL '1 hour 5 minutes'),
    (v_user_id, 'sleep',  '{"duration_mins": 55, "notes": "Midday crib nap"}'::jsonb,              NOW() - INTERVAL '1 hour 15 minutes'),
    (v_user_id, 'diaper', '{"type": "mixed"}'::jsonb,                                              NOW() - INTERVAL '3 hours 10 minutes'),
    (v_user_id, 'feed',   '{"bottle_type": "breastmilk", "amount_ml": 150, "duration_mins": 15}'::jsonb, NOW() - INTERVAL '3 hours 30 minutes'),
    (v_user_id, 'sleep',  '{"duration_mins": 68, "notes": "Morning nap"}'::jsonb,                  NOW() - INTERVAL '4 hours 15 minutes'),
    (v_user_id, 'diaper', '{"type": "wet"}'::jsonb,                                                NOW() - INTERVAL '6 hours 20 minutes'),
    (v_user_id, 'feed',   '{"side": "right", "duration_mins": 20}'::jsonb,                         NOW() - INTERVAL '6 hours 35 minutes'),

    -- Yesterday's naps (for adaptive wake-window learning)
    (v_user_id, 'sleep',  '{"duration_mins": 45, "notes": "Afternoon catnap"}'::jsonb,             NOW() - INTERVAL '22 hours'),
    (v_user_id, 'sleep',  '{"duration_mins": 75, "notes": "Midday nap"}'::jsonb,                   NOW() - INTERVAL '25 hours 15 minutes'),
    (v_user_id, 'sleep',  '{"duration_mins": 60, "notes": "Morning nap"}'::jsonb,                  NOW() - INTERVAL '28 hours 30 minutes'),

    -- 2 days ago naps (for adaptive wake-window learning)
    (v_user_id, 'sleep',  '{"duration_mins": 50, "notes": "Afternoon nap"}'::jsonb,                NOW() - INTERVAL '46 hours'),
    (v_user_id, 'sleep',  '{"duration_mins": 70, "notes": "Midday nap"}'::jsonb,                   NOW() - INTERVAL '49 hours 20 minutes'),
    (v_user_id, 'sleep',  '{"duration_mins": 65, "notes": "Morning nap"}'::jsonb,                  NOW() - INTERVAL '52 hours 40 minutes');

  -- 4. Seed 7-Day Maternal Mood Logs (populates State of Mind heart, donut & 7-day chart)
  INSERT INTO public.maternal_mood_logs (user_id, score, tags, notes, logged_date)
  VALUES
    (v_user_id, 4, ARRAY['Quiet Time', 'Grateful']::TEXT[],           'Luna smiled during tummy time and settled easily for her morning nap.', CURRENT_DATE),
    (v_user_id, 5, ARRAY['Partner Support', 'Grateful']::TEXT[],      'Got a full morning shower and warm tea while partner took the first wake window.', CURRENT_DATE - 1),
    (v_user_id, 3, ARRAY['Baby''s Feeding', 'Sleep Deprivation']::TEXT[], 'Extra night waking, took it slow and rested during the midday nap.', CURRENT_DATE - 2),
    (v_user_id, 4, ARRAY['Physical Healing', 'Quiet Time']::TEXT[],   'Pelvic floor breathing felt much stronger today.', CURRENT_DATE - 3),
    (v_user_id, 2, ARRAY['Sleep Deprivation', 'Overwhelmed']::TEXT[], 'Short naps all afternoon; used box breathing to reset.', CURRENT_DATE - 4),
    (v_user_id, 4, ARRAY['Partner Support', 'Baby''s Feeding']::TEXT[], 'Smooth feeding rhythm and a nice stroller walk outside.', CURRENT_DATE - 5),
    (v_user_id, 4, ARRAY['Grateful', 'Quiet Time']::TEXT[],           'Starting the week feeling steady and supported.', CURRENT_DATE - 6);

  -- 5. Seed Maternal Recovery & Hydration Logs (5 days of history)
  INSERT INTO public.maternal_recovery_logs (user_id, logged_date, water_glasses, completed_exercises)
  VALUES
    (v_user_id, CURRENT_DATE,     7, ARRAY['ex-1', 'ex-2']::TEXT[]),
    (v_user_id, CURRENT_DATE - 1, 9, ARRAY['ex-1', 'ex-2', 'ex-3']::TEXT[]),
    (v_user_id, CURRENT_DATE - 2, 8, ARRAY['ex-1', 'ex-2']::TEXT[]),
    (v_user_id, CURRENT_DATE - 3, 6, ARRAY['ex-1']::TEXT[]),
    (v_user_id, CURRENT_DATE - 4, 8, ARRAY['ex-1', 'ex-2', 'ex-3']::TEXT[]);

  -- 6. Seed WHO Growth Measurements (Birth through 6 Months)
  INSERT INTO public.growth_measurements (user_id, measured_on, weight_lbs, length_in)
  VALUES
    (v_user_id, (CURRENT_DATE - INTERVAL '168 days')::DATE,  7.5, 19.8),
    (v_user_id, (CURRENT_DATE - INTERVAL '138 days')::DATE,  9.8, 21.4),
    (v_user_id, (CURRENT_DATE - INTERVAL '108 days')::DATE, 11.9, 23.0),
    (v_user_id, (CURRENT_DATE - INTERVAL '48 days')::DATE,  14.5, 24.8),
    (v_user_id, CURRENT_DATE,                               16.4, 26.2);

  RAISE NOTICE 'Materna demo data seeded successfully for % (user_id: %)', v_demo_email, v_user_id;
END $$;
