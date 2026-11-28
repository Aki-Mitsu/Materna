# Materna: Feature-by-Feature Implementation & Clinical Application

This document maps every core feature in **Materna** to its **clinical/scientific foundation** (detailed in [reference.md](reference.md)) and documents **how it is implemented** across the application, database, and UI.

---

## Feature 1: 52-Week Infant Developmental Engine & Animated Stage Visuals

### Clinical Reference
* **WHO Child Growth Standards (0–24 Months):** Sex-pooled 50th-percentile ($P_{50}$) non-linear weight and length velocity curves and Z-score percentile distributions.
* **CDC & AAP 2022 Milestone Surveillance Revision (Zubler et al., 2022):** Weekly sequencing across Motor, Cognitive, Language, and Social domains using the $\ge 75\%$ population attainment criterion.

### How We Applied It
* **52-Week Dataset (`lib/data/babyMilestones52.ts`):** Stores week-by-week titles, developmental categories, summaries, actionable parent tips, and WHO median weight/length benchmarks (`kg`/`lbs`, `cm`/`in`).
* **Real-Time Age Engine (`lib/utils.ts`):** `calculatePostpartumAge()` parses local `YYYY-MM-DD` birth dates against the live client clock to compute exact `weeks`, `days`, and `totalDays` (never resetting to a static anchor).
* **Dynamic 13-Stage Animated Baby Visuals (`components/shared/HeroGreeting.tsx`, `app/globals.css`, `public/images/baby-stages/0month.png–12month.png`):**
  * Automatically maps infant age (`0–1w` Newborn through `45–52w` 12 Months) to its corresponding illustration.
  * Applies stage-specific CSS animations with `prefers-reduced-motion` support:
    * **Newborn (`0month`):** Exact `clip-path` isolation so only the two outer `z z Z` letters float gently while the swaddled baby rests.
    * **Month 2 (`2month`):** Gentle limb-kicking animation (`.animate-baby-limbs`).
    * **Months 1, 3–12:** Feathered radial-mask head tilt (`.animate-baby-head`) parameterized per stage via `--head-x`, `--head-y`, `--pivot-x`, `--pivot-y`, and radii CSS variables.
* **WHO Growth Tracking & 1st Birthday Celebration (`NewbornGrowthMilestones.tsx`, `HeroGreeting.tsx`):**
  * Logistic Z-score approximation computes infant weight and length percentiles (`1st–99th %ile`) with instant `cm/kg` &harr; `in/lbs` switching.
  * Persists measurements to `public.growth_measurements` and completed milestones to `profiles.completed_milestones` (firing `canvas-confetti` on check-off).
  * Triggers a **1st Birthday Celebration Modal** (`ModalPortal` + multi-burst confetti) once `totalDays >= 365`, persisted in `localStorage` with a replayable **`1 Year Old!`** badge.

---

## Feature 2: Adaptive Sweet-Spot Nap Predictor & Live Sleep Timer

### Clinical Reference
* **Two-Process Model of Sleep Regulation (Borbély, 1982; 2016):** Homeostatic sleep pressure (**Process S**, adenosine accumulation) governs awake tolerance across the first year.
* **AASM / AAP Consensus Statement (Paruthi et al., 2016) & National Sleep Foundation:** 24-hour sleep targets (`14–17h` for 0–3m; `12–16h` for 4–11m) and age-specific daytime wake windows (`30–60m` at 0–3w expanding to `180–240m` at 36–52w).
* **HPA Axis & Overtiredness (Gunnar & Donzella, 2002; Mindell et al., 2015):** Exceeding wake windows triggers cortisol/adrenaline spikes that impair settling; short catnaps (`< 35m`) only partially clear sleep pressure.

### How We Applied It
* **Adaptive Prediction Engine (`lib/napPredictor.ts`, documented in [adaptive-nap-predictor.md](adaptive-nap-predictor.md)):**
  1. **52-Week Age Baseline (`getBaseWakeWindowMins`):** Full 0–52 week lookup calibrated to `3` vs `4` daily nap targets.
  2. **Personal Rolling Calibration:** Extracts observed daytime wake windows from recent `baby_logs` (`sleep`), filters out overnight gaps (`> 360m`) and invalid overlaps (`< 25m`), and blends **70% personal average + 30% age baseline** once `>= 3` valid naps exist.
  3. **Diurnal Progression:** Applies `0.85x` for Nap #1 (morning window) and `1.15x` for the final pre-bedtime window.
  4. **Short-Nap Recovery:** Multiplies the next wake window by `0.85x` whenever the previous nap lasted `< 35m`.
  5. **Sweet-Spot Window & Reason Tags:** Outputs a 15-minute Sweet Spot clock range (`-7m` to `+8m`) plus explanation chips (e.g., *Learned from 5 naps*, *Morning window*, *Shortened after 28m nap*).
* **Live Start-to-Wake Timer & Forgotten-Timer Safeguard (`components/postpartum/NextNapPredictor.tsx`, `lib/context/MaternaContext.tsx`):**
  * Tapping **"Baby Went to Sleep"** persists `profiles.baby_sleeping_since` and ticks live elapsed minutes.
  * Tapping **"Baby Just Woke Up"** logs the exact duration into `baby_logs` and resets `profiles.last_wake_at`.
  * **Stale-Timer Guard (`>= 300m` / 5 hours):** Automatically switches to a recovery prompt with quick presets (`30m`, `45m`, `1h`, `1h 30m`, `2h`), custom minutes input, and **Discard Timer** (`discardBabySleep()`) so forgotten timers never save multi-day naps.
* **Synchronized Bell Alerts (`components/shared/Navbar.tsx`):** Uses the same `predictNextNap()` calculation so top-bar notifications match the dashboard card.

---

## Feature 3: One-Tap Newborn Care Logger & Activity Timeline

### Clinical Reference
* **Neonatal Pediatric Care Standards:** Tracking feeding frequency (3h newborn rhythm transitioning to regular infant intervals) and wet diaper output (`6+` wet diapers/day) validates healthy hydration and milk transfer.

### How We Applied It
* **Quick-Log Dashboard (`components/postpartum/BabyQuickLogSummary.tsx`):**
  * Computes live daily totals (`feedsCount`, `diapersCount`, `sleepMinsToday`) directly from `baby_logs` (zero hardcoded fallbacks) with live `formatTimeAgo()` relative timestamps.
  * Provides 1-tap quick buttons (`+ Nurse L`, `+ Nurse R`, `+ Wet Diaper`) and detailed edit modals for nursing side/duration, bottle `ml`, diaper type, and sleep duration.
* **Recent Activity History & Safe Deletion (`BabyQuickLogSummary.tsx`, `ConfirmDeleteModal.tsx`):**
  * Full-screen `<ModalPortal>` timeline with pinned header/footer and scrollable log list.
  * Deleting any history item triggers `ConfirmDeleteModal` first; deleting a sleep log automatically re-syncs `profiles.last_wake_at` to the previous real sleep log.
* **Age-Aware Feed Notifications (`Navbar.tsx`):** Uses `formatTimeAgo()` so multi-day gaps display cleanly (e.g., *Last logged 9d ago*) and adapts the rhythm label for `< 12` weeks vs older infants.

---

## Feature 4: Maternal Physical Recovery, Pelvic Floor & Hydration Hub

### Clinical Reference
* **ACOG Fourth-Trimester Postpartum Care Guidelines:** Recognizes continuous maternal rehabilitation across the first year, distinguishing acute healing from progressive core/pelvic floor reintegration and lactation hydration needs.

### How We Applied It
* **4-Stage 52-Week Curriculum (`lib/data/maternalRecovery52.ts`, `app/(dashboard)/recovery/page.tsx`):**
  * Dynamically selects Stage 1 (Weeks 1–3: Acute Healing), Stage 2 (Weeks 4–7: Tissue Remodeling), Stage 3 (Weeks 8–16: Core & Pelvic Reintegration), or Stage 4 (Weeks 17–52+: Functional Stamina) based on postpartum week.
  * Renders a horizontally scrollable mobile stepper (4-column grid on desktop), stage-calibrated bodily checkpoints, gentle daily movement checklists, and nutrition/lactation categories.
* **Persisted Daily Hydration & Exercise Logs (`maternal_recovery_logs`):**
  * Keyed by `(user_id, logged_date)` so glass counts (`0–10`) and completed exercises persist across sessions, with a portal-mounted **Recovery & Hydration History** modal.

---

## Feature 5: State of Mind Wellness & Emotional Momentum Analytics

### Clinical Reference
* **Edinburgh Postnatal Depression Scale (EPDS) Principles:** Frequent, low-barrier mood self-monitoring paired with contextual trigger tracking helps surface postpartum mood and anxiety shifts early.
* **Vagus Nerve Regulation:** Paced 4-4-4 box breathing activates parasympathetic calm during high-stress caregiving moments.

### How We Applied It
* **State of Mind Card (`components/postpartum/MaternalMoodReflection.tsx`):**
  * 5-point check-in scale (*Depleted, Fragile, Balanced, Grounded, Joyful*) using minimal `lucide-react` outline icons (`CloudRain`, `Feather`, `Waves`, `Sprout`, `Sparkles`).
  * Contextual trigger tags, optional journal note, bottom-center `<ModalPortal>` toast confirmations, and confirmation-guarded deletion in **Mood History**.
* **Recency-Weighted Weekly Momentum (`lib/utils.ts` — `calculateWeeklyMoodMomentum`):**
  * Computes an Exponential Moving Average ($\alpha = 0.4$) resetting Mondays at 12:00 AM, powering the glowing 3D heart percentage and live SVG donut chart (`Happy` / `Calm` / `Fragile`).
* **Mood Analytics & Breathing Reset (`app/(dashboard)/mood/page.tsx`):**
  * Live 7-day mood trajectory bar chart, `This Week` vs `All Time` root-cause tag breakdown, and an interactive 1-minute **Vagus Nerve Box Reset** (`Inhale` / `Hold` / `Exhale` 4s cycle).

---

## Feature 6: Serenity Audio Sanctuary

### Clinical Reference
* **Acoustic Calming Reflex & Sensory Regulation:** Continuous low-frequency pink/white noise and gentle rhythmic soundscapes mimic intra-uterine acoustics to soothe infants and lower maternal arousal.

### How We Applied It
* **Web Audio Synthesizer (`lib/serenityAudio.ts`, `components/postpartum/SerenityAudioPlayer.tsx`):**
  * Synthesizes 5 ambient soundscapes (*Harmonious Wind*, *Silent Streams*, *Celestial Calm*, *Piano Instrument*, *Peaceful Rain*) directly in the browser with zero external audio hosting dependencies.
  * Styled with a left-to-right lightened plum gradient (`#92699B` &rarr; `#7A5583` &rarr; `#5D3D66`), white `<LotusIcon />` emblems (`brightness-0 invert`) inside pastel track circles, volume/mute controls, playback timer, and Supabase-persisted `profiles.favorite_tracks`.

---

## Feature 7: Ask Materna AI Clinical Companion

### Clinical Reference
* **AAP Safe Sleep Guidelines (Moon et al., 2022):** Enforces ABCs of safe sleep (Alone, Back, bare Crib), no honey `< 12m`, no plain water `< 6m`.
* **Postpartum Clinical Triage & Crisis Support:** Immediate escalation for postpartum hemorrhage, preeclampsia symptoms, infant fever `< 3m`, and perinatal mental health crises (`988`, `1-833-943-5746`, `911`).

### How We Applied It
* **Authenticated AI Endpoint (`app/api/ai/route.ts`, `lib/ai/guardrails.ts`):**
  * Requires a verified Supabase session (`401` if unauthenticated) and enforces per-`user.id` rate limiting (`20 req/min` with automatic stale-bucket eviction).
  * Fetches `full_name`, `baby_name`, and `baby_birth_date` server-side from `public.profiles` rather than trusting client-supplied profile strings.
  * Runs deterministic pre-LLM input guardrails (`crisis`, `red_flag`, `medication`, `scope`) and post-LLM output sanitization, backed by Google Gemini (`x-goog-api-key` header) with a clinical contextual fallback engine.
* **Chat UI (`components/shared/AiAssistantModal.tsx`):** Portal-mounted chat dialog with safety badges, one-tap crisis hotline buttons, and safe React markdown rendering (zero `dangerouslySetInnerHTML`).

---

## Feature 8: Onboarding, Motion Design & Responsive Sanctuary Shell

### How We Applied It
* **Blooming Sanctuary Transition (`app/(auth)/onboarding/page.tsx`, `components/shared/SanctuaryLoader.tsx`):** Replaces abrupt post-onboarding redirects with a breathing-halo Lotus medallion and an organic 3-step personalization checklist (`380ms` &rarr; `920ms` &rarr; `2150ms`) before entering `/`.
* **Scroll-Triggered Container Reveals (`components/shared/ScrollReveal.tsx`, `app/globals.css`):** Top hero/header divs reveal immediately while lower cards reveal via `IntersectionObserver` (`380ms`) with staggered `.reveal-child` inner elements (`350ms`, `45ms` increments).
* **Full-Screen Modals & Toasts (`components/shared/ModalPortal.tsx`):** Mounts all dialogs, delete confirmations, and bottom-center toast banners directly to `document.body` so CSS transforms never clip backdrops or jump modals.
* **Mobile-First Responsiveness:** Enforces `min-w-0`, `flex-wrap`, and `truncate` across narrow mobile grids, minimal hover states in `Navbar.tsx`, and a floating pill `BottomNav.tsx`.

---

## Feature 9: Security, Privacy & Data Portability

### How We Applied It
* **Row-Level Security (`supabase/migrations/01–04`):**
  * All 5 tables (`profiles`, `baby_logs`, `maternal_mood_logs`, `maternal_recovery_logs`, `growth_measurements`) enforce `auth.uid()` on both `USING` and `WITH CHECK` policies.
  * `handle_new_user()` trigger safely validates `baby_birth_date` metadata against malformed casts.
* **Hardened Auth & API Routes:**
  * `app/auth/callback/route.ts` validates `next` to allow only same-origin relative paths (preventing open redirects).
  * `app/api/user/export/route.ts` neutralizes CSV formula injection (`=`, `+`, `-`, `@`, `\t`, `\r`) and sets `Cache-Control: no-store, private`.
  * `app/api/user/delete/route.ts` verifies every table delete and resets `profiles` PII fields including `baby_sleeping_since: null`.
* **HTTP Security Headers & Scoped Storage (`next.config.ts`, `lib/context/MaternaContext.tsx`):**
  * Sets `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.
  * Caches profile state in `sessionStorage` (cleaning up legacy `localStorage` PII entries) and logs sanitized error codes/messages.
