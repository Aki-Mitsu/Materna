# Adaptive Nap Predictor — Implementation Plan

This document outlines how to upgrade Materna’s **Next Nap Predictor** from a static age-based timer into an adaptive, personalized prediction engine using existing `babyLogs` and `profile` data.

---

## 1. Current Limitation
Currently, `calculatePostpartumAge()` in `lib/utils.ts` returns a static `recommendedWakeWindowMins` capped at `120m` (2 hours) for all babies 16+ weeks old, and `NextNapPredictor.tsx` simply adds that fixed number to `lastWakeTimestamp`.

---

## 2. Prediction Pipeline (5 Steps)

### Step 1: 52-Week Age Baseline
Replace the 5-step cap with a full 52-week pediatric wake-window curve, adjusted by the user's selected `napTarget` (`3` vs `4` naps):

| Baby Age (Weeks) | Base Wake Window (4-Nap Target) | Base Wake Window (3-Nap Target) |
| :--- | :--- | :--- |
| `0 – 3` weeks | `50m` | `55m` |
| `4 – 7` weeks | `70m` | `75m` |
| `8 – 11` weeks | `85m` | `95m` |
| `12 – 15` weeks | `100m` | `110m` |
| `16 – 23` weeks | `115m` | `130m` |
| `24 – 35` weeks | `140m` | `165m` |
| `36 – 52` weeks | `175m` | `200m` |

### Step 2: Personal Rolling Calibration (Learning from `babyLogs`)
Using the baby's recent `sleep` logs (sorted chronologically):
1. Note that each `sleep` log's `timestamp` represents **wake-up time**, and `sleepStart = timestamp - duration_mins`.
2. For each consecutive pair of daytime naps (`prevNap` &rarr; `nextNap`):
   * `observedWakeMins = (nextNapStart - prevNapWake) / 60000`
3. Filter out overnight gaps or data errors: keep only `observedWakeMins` between `25` and `360` minutes.
4. Take up to the **last 7 valid wake windows** (weighted more heavily toward the most recent 3).
5. **Blending rule:**
   * `< 3` valid samples: `100%` age baseline (`confidence: 'baseline'`)
   * `>= 3` valid samples: `70%` personal average + `30%` age baseline (`confidence: 'personalized'`)

### Step 3: Time-of-Day / Nap Progression Multiplier
Wake windows naturally widen across the day as sleep pressure builds:
* **Nap #1 (Morning):** `0.85x` of calibrated baseline
* **Midday Naps (#2 – #3):** `1.00x` of calibrated baseline
* **Final Nap of the Day (`nextNapNumber >= napTarget`):** `1.15x` of calibrated baseline

### Step 4: Short-Nap Recovery Rule
Check the most recent completed sleep log (`lastSleep`):
* If `lastSleep.details.duration_mins < 35` (catnap), multiply the predicted wake window by **`0.85`** (15% shorter) so the parent catches sleepy cues before overtiredness sets in.

### Step 5: "Sweet Spot" Window & Explanation
Instead of a single rigid minute, output a **15-minute Sweet Spot range** (`± 7m` around the target) and human-readable reason tags:
* **Example UI:**
  * Primary display: `1:45 PM – 2:00 PM` (or `In 25m – 40m`)
  * Reason pills: `Calibrated from 5 naps` · `Shortened after 28m catnap` · `Morning window`

---

## 3. Proposed Code (`lib/napPredictor.ts`)

```ts
import type { BabyLog } from '@/types/database';

export interface NapPredictionInput {
  babyWeeks: number;
  napTarget: number; // 3 or 4
  nextNapNumber: number;
  lastWakeTimestamp: string;
  babyLogs: BabyLog[];
}

export interface NapPredictionResult {
  /** Center target wake window in minutes */
  targetWakeWindowMins: number;
  /** Sweet-spot start (minutes from wake) */
  sweetSpotStartMins: number;
  /** Sweet-spot end (minutes from wake) */
  sweetSpotEndMins: number;
  /** Whether personal sleep history was used */
  isPersonalized: boolean;
  /** Number of recent wake windows used for calibration */
  sampleCount: number;
  /** Short human-readable explanation tags */
  reasons: string[];
}

export function getBaseWakeWindowMins(weeks: number, napTarget: number): number {
  const isThreeNaps = napTarget <= 3;
  if (weeks < 4) return isThreeNaps ? 55 : 50;
  if (weeks < 8) return isThreeNaps ? 75 : 70;
  if (weeks < 12) return isThreeNaps ? 95 : 85;
  if (weeks < 16) return isThreeNaps ? 110 : 100;
  if (weeks < 24) return isThreeNaps ? 130 : 115;
  if (weeks < 36) return isThreeNaps ? 165 : 140;
  return isThreeNaps ? 200 : 175;
}

export function predictNextNap({
  babyWeeks,
  napTarget,
  nextNapNumber,
  babyLogs,
}: NapPredictionInput): NapPredictionResult {
  const baselineMins = getBaseWakeWindowMins(babyWeeks, napTarget);
  const reasons: string[] = [];

  // 1. Extract recent daytime wake windows from sleep logs (oldest -> newest)
  const sleepLogs = babyLogs
    .filter((l) => l.log_type === 'sleep' && (l.details.duration_mins ?? 0) > 0)
    .slice(0, 20)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const observedWakeWindows: number[] = [];
  for (let i = 1; i < sleepLogs.length; i++) {
    const prevWakeMs = new Date(sleepLogs[i - 1].timestamp).getTime();
    const currWakeMs = new Date(sleepLogs[i].timestamp).getTime();
    const currDurMs = (sleepLogs[i].details.duration_mins ?? 0) * 60000;
    const currSleepStartMs = currWakeMs - currDurMs;
    const wakeMins = Math.round((currSleepStartMs - prevWakeMs) / 60000);

    // Filter out overnight sleep (> 6h awake) or overlapping/invalid logs (< 25m)
    if (wakeMins >= 25 && wakeMins <= 360) {
      observedWakeWindows.push(wakeMins);
    }
  }

  const recentSamples = observedWakeWindows.slice(-7);
  let calibratedMins = baselineMins;
  const isPersonalized = recentSamples.length >= 3;

  if (isPersonalized) {
    const personalAvg =
      recentSamples.reduce((sum, m) => sum + m, 0) / recentSamples.length;
    calibratedMins = personalAvg * 0.7 + baselineMins * 0.3;
    reasons.push(`Learned from ${recentSamples.length} recent naps`);
  } else {
    reasons.push(`Week ${babyWeeks} baseline`);
  }

  // 2. Time-of-day / nap progression factor
  if (nextNapNumber <= 1) {
    calibratedMins *= 0.85;
    reasons.push('Shorter morning window');
  } else if (nextNapNumber >= napTarget) {
    calibratedMins *= 1.15;
    reasons.push('Longer pre-bedtime window');
  }

  // 3. Short-nap recovery adjustment
  const latestSleep = sleepLogs[sleepLogs.length - 1];
  const latestDuration = latestSleep?.details.duration_mins ?? 0;
  if (latestSleep && latestDuration > 0 && latestDuration < 35) {
    calibratedMins *= 0.85;
    reasons.push(`Adjusted after ${latestDuration}m catnap`);
  }

  const targetWakeWindowMins = Math.min(300, Math.max(35, Math.round(calibratedMins)));
  const sweetSpotStartMins = Math.max(30, targetWakeWindowMins - 7);
  const sweetSpotEndMins = targetWakeWindowMins + 8;

  return {
    targetWakeWindowMins,
    sweetSpotStartMins,
    sweetSpotEndMins,
    isPersonalized,
    sampleCount: recentSamples.length,
    reasons,
  };
}
```

---

## 4. UI Integration Plan

### `components/postpartum/NextNapPredictor.tsx`
1. Call `predictNextNap(...)` instead of relying solely on `postData.recommendedWakeWindowMins`.
2. Update the header pill to show the adaptive target (e.g., `Sweet spot: 2h 38m – 2h 53m` or `Wake window: ~2h 45m`).
3. Display the **Sweet Spot clock range** (e.g., `Approx. 1:45 PM – 2:00 PM • Nap #2`).
4. Render subtle reason chips under the predicted time (`bg-[#F7EDF5] text-[#784776]`) so the mother understands *why* the prediction shifted.

### `components/shared/Navbar.tsx`
* Use the same `predictNextNap(...)` helper for the live notification bell countdown so the bell popover and dashboard card always match.

---

## 5. Edge Cases & Safeguards
* **New accounts (`< 3` sleep logs):** Gracefully uses the 52-week age baseline + nap-of-day & catnap rules.
* **Stale sleep timer:** Already guarded by `STALE_SLEEP_THRESHOLD_MINS = 300` so multi-day forgotten timers cannot pollute `observedWakeWindows`.
* **Overnight gaps:** Any gap `> 360m` (6 hours) between wake and next sleep is excluded from daytime wake-window averaging.
