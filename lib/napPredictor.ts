import type { BabyLog } from '@/types/database';

export interface NapPredictionInput {
  babyWeeks: number;
  napTarget: number; // 3 or 4
  nextNapNumber: number;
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

/**
 * Returns the pediatric baseline wake window (in minutes) for weeks 0–52,
 * aligned with docs/reference.md (AASM/AAP & NSF infant sleep architecture).
 */
export function getBaseWakeWindowMins(weeks: number, napTarget = 4): number {
  const isThreeNaps = napTarget <= 3;
  if (weeks < 4) return isThreeNaps ? 55 : 45;
  if (weeks < 8) return isThreeNaps ? 70 : 60;
  if (weeks < 12) return isThreeNaps ? 90 : 75;
  if (weeks < 16) return isThreeNaps ? 110 : 95;
  if (weeks < 24) return isThreeNaps ? 135 : 120;
  if (weeks < 36) return isThreeNaps ? 175 : 150;
  return isThreeNaps ? 210 : 180;
}

/**
 * Adaptive nap predictor combining:
 * 1. 52-week pediatric wake-window baseline
 * 2. Personal rolling average of recent daytime wake windows (when >= 3 naps logged)
 * 3. Time-of-day / nap progression multiplier (morning shorter, pre-bedtime longer)
 * 4. Short-nap recovery adjustment (< 35m catnap -> 15% shorter next window)
 */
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

    // Exclude overnight sleep (> 6h awake) or overlapping/invalid logs (< 25m)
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
    reasons.push(`Learned from ${recentSamples.length} naps`);
  } else {
    reasons.push(`Wk ${babyWeeks} baseline`);
  }

  // 2. Time-of-day / nap progression factor
  if (nextNapNumber <= 1) {
    calibratedMins *= 0.85;
    reasons.push('Morning window');
  } else if (nextNapNumber >= napTarget) {
    calibratedMins *= 1.15;
    reasons.push('Pre-bedtime window');
  }

  // 3. Short-nap recovery adjustment (< 35m catnap)
  const latestSleep = sleepLogs[sleepLogs.length - 1];
  const latestDuration = latestSleep?.details.duration_mins ?? 0;
  if (latestSleep && latestDuration > 0 && latestDuration < 35) {
    calibratedMins *= 0.85;
    reasons.push(`Shortened after ${latestDuration}m nap`);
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
