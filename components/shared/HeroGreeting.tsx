'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import Image from 'next/image';
import confetti from 'canvas-confetti';
import {
  Ruler,
  Scale,
  Sparkles,
  Heart,
  Cake,
  X,
} from 'lucide-react';
import { useMaterna } from '@/lib/context/MaternaContext';
import { calculatePostpartumAge } from '@/lib/utils';
import { BABY_52_WEEKS } from '@/lib/data/babyMilestones52';
import { ModalPortal } from '@/components/shared/ModalPortal';

function estimatePercentile(value: number | null | undefined, median: number, cv = 0.12): number {
  if (value === null || value === undefined || !Number.isFinite(value) || median <= 0) {
    return 50;
  }
  const z = (value - median) / (median * cv);
  const cdf = 1 / (1 + Math.exp(-1.702 * z));
  return Math.min(99, Math.max(1, Math.round(cdf * 100)));
}

function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

interface BabyStageVisual {
  src: string;
  stage: number;
  mode: 'breathe' | 'head-tilt' | 'limbs';
  headX: string;
  headY: string;
  pivotX: string;
  pivotY: string;
  bodyRx?: string;
  bodyRy?: string;
  headRx?: string;
  headRy?: string;
}

function getBabyStageVisual(week: number, totalDays: number): BabyStageVisual {
  // 0-1 week (Newborn) -> weeks 1-4 (1m) -> ... -> 45-52 weeks (12m)
  let stage = 0;
  if (totalDays <= 7 || week <= 0) stage = 0;
  else if (week <= 4) stage = 1;
  else if (week <= 8) stage = 2;
  else if (week <= 12) stage = 3;
  else if (week <= 16) stage = 4;
  else if (week <= 20) stage = 5;
  else if (week <= 24) stage = 6;
  else if (week <= 28) stage = 7;
  else if (week <= 32) stage = 8;
  else if (week <= 36) stage = 9;
  else if (week <= 40) stage = 10;
  else if (week <= 44) stage = 11;
  else stage = 12;

  const coords: Record<
    number,
    {
      headX: string;
      headY: string;
      pivotX: string;
      pivotY: string;
      bodyRx?: string;
      bodyRy?: string;
      headRx?: string;
      headRy?: string;
    }
  > = {
    0: { headX: '43%', headY: '38%', pivotX: '48%', pivotY: '55%' },
    1: { headX: '54%', headY: '36%', pivotX: '52%', pivotY: '56%' },
    // Stage 2 (5-8w): animate the raised kicking feet & little hands instead of head
    2: {
      headX: '80%',
      headY: '52%',
      pivotX: '68%',
      pivotY: '66%',
      bodyRx: '18%',
      bodyRy: '16%',
      headRx: '24%',
      headRy: '22%',
    },
    3: { headX: '57%', headY: '36%', pivotX: '54%', pivotY: '55%' },
    4: {
      headX: '28%',
      headY: '54%',
      pivotX: '42%',
      pivotY: '60%',
      bodyRx: '22%',
      bodyRy: '24%',
      headRx: '27%',
      headRy: '30%',
    },
    5: { headX: '53%', headY: '36%', pivotX: '52%', pivotY: '55%' },
    6: { headX: '48%', headY: '31%', pivotX: '49%', pivotY: '50%' },
    7: { headX: '38%', headY: '34%', pivotX: '42%', pivotY: '55%' },
    8: { headX: '49%', headY: '31%', pivotX: '49%', pivotY: '50%' },
    9: { headX: '55%', headY: '34%', pivotX: '53%', pivotY: '52%' },
    10: {
      headX: '70%',
      headY: '36%',
      pivotX: '65%',
      pivotY: '58%',
      bodyRx: '24%',
      bodyRy: '22%',
      headRx: '29%',
      headRy: '26%',
    },
    11: {
      headX: '36%',
      headY: '28%',
      pivotX: '40%',
      pivotY: '52%',
      bodyRx: '28%',
      bodyRy: '24%',
      headRx: '32%',
      headRy: '27%',
    },
    12: {
      headX: '46%',
      headY: '26%',
      pivotX: '48%',
      pivotY: '49%',
      bodyRx: '28%',
      bodyRy: '23%',
      headRx: '32%',
      headRy: '26%',
    },
  };

  const src = `/images/baby-stages/${stage}month.png`;

  return {
    src,
    stage,
    mode: stage === 0 ? 'breathe' : stage === 2 ? 'limbs' : 'head-tilt',
    ...coords[stage],
  };
}

export function HeroGreeting() {
  const { profile, growthMeasurements, isInitialized } = useMaterna();
  const postData = calculatePostpartumAge(profile.baby_birth_date);
  const babyName = profile.baby_name || 'Baby';
  const motherName = profile.full_name || 'Mama';
  const currentWeek = Math.min(Math.max(postData.weeks || 1, 1), 52);
  const isOneYearOrOlder = Boolean(profile.baby_birth_date) && postData.totalDays >= 365;

  const [unitSystem, setUnitSystem] = useState<'imperial' | 'metric'>('metric');
  const [showBirthdayModal, setShowBirthdayModal] = useState(false);
  const confettiCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const confettiInstanceRef = useRef<ReturnType<typeof confetti.create> | null>(null);

  const fireBirthdayConfetti = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const canvas = confettiCanvasRef.current;
      let fire: ((opts?: confetti.Options) => unknown) = confetti;
      if (canvas) {
        if (!confettiInstanceRef.current) {
          confettiInstanceRef.current = confetti.create(canvas, {
            resize: true,
            useWorker: false,
          });
        }
        fire = confettiInstanceRef.current;
      }

      const colors = ['#9E4875', '#DF6385', '#F6B89E', '#B48ECB', '#FFD166', '#FFFFFF'];
      fire({
        particleCount: 90,
        spread: 85,
        startVelocity: 45,
        scalar: 1.05,
        ticks: 220,
        origin: { x: 0.5, y: 0.55 },
        colors,
      });
      setTimeout(() => {
        fire({
          particleCount: 55,
          angle: 60,
          spread: 60,
          startVelocity: 42,
          origin: { x: 0.1, y: 0.65 },
          colors,
        });
        fire({
          particleCount: 55,
          angle: 120,
          spread: 60,
          startVelocity: 42,
          origin: { x: 0.9, y: 0.65 },
          colors,
        });
      }, 220);
      setTimeout(() => {
        fire({
          particleCount: 45,
          spread: 110,
          startVelocity: 30,
          gravity: 0.85,
          origin: { x: 0.5, y: 0.2 },
          colors,
        });
      }, 480);
    } catch {
      // Ignore confetti errors in non-canvas environments
    }
  }, []);

  // Reset instance when modal closes and auto-fire once canvas is mounted when modal opens
  useEffect(() => {
    if (!showBirthdayModal) {
      confettiInstanceRef.current = null;
      return;
    }
    const frame = requestAnimationFrame(() => {
      fireBirthdayConfetti();
    });
    return () => cancelAnimationFrame(frame);
  }, [showBirthdayModal, fireBirthdayConfetti]);

  useEffect(() => {
    if (!isInitialized || !isOneYearOrOlder || typeof window === 'undefined') return;
    const storageKey = `materna_first_birthday_celebrated_${profile.baby_birth_date?.split('T')[0] || 'default'}`;
    const alreadyCelebrated = localStorage.getItem(storageKey);
    if (!alreadyCelebrated) {
      const timer = setTimeout(() => {
        setShowBirthdayModal(true);
      }, 650);
      return () => clearTimeout(timer);
    }
  }, [isInitialized, isOneYearOrOlder, profile.baby_birth_date]);

  const dismissBirthdayModal = () => {
    if (typeof window !== 'undefined' && profile.baby_birth_date) {
      const storageKey = `materna_first_birthday_celebrated_${profile.baby_birth_date.split('T')[0]}`;
      localStorage.setItem(storageKey, 'true');
    }
    setShowBirthdayModal(false);
  };

  const activeMilestone =
    BABY_52_WEEKS.find((w) => w.week === currentWeek) ||
    BABY_52_WEEKS[0];

  const latestLogged = growthMeasurements[0];
  const rawLengthIn = profile.baby_length_in ?? latestLogged?.length_in ?? null;
  const rawWeightLbs = profile.baby_weight_lbs ?? latestLogged?.weight_lbs ?? null;

  const displayLength =
    unitSystem === 'imperial'
      ? `${rawLengthIn !== null ? Number(rawLengthIn.toFixed(1)) : activeMilestone.lengthInches} in`
      : `${rawLengthIn !== null ? Number((rawLengthIn * 2.54).toFixed(1)) : activeMilestone.lengthCm} cm`;

  const displayWeight =
    unitSystem === 'imperial'
      ? `${rawWeightLbs !== null ? Number(rawWeightLbs.toFixed(1)) : activeMilestone.weightLbs} lbs`
      : `${rawWeightLbs !== null ? Number((rawWeightLbs * 0.45359237).toFixed(1)) : activeMilestone.weightKg} kg`;

  const lengthPct = estimatePercentile(rawLengthIn, activeMilestone.lengthInches, 0.04);
  const weightPct = estimatePercentile(rawWeightLbs, activeMilestone.weightLbs, 0.13);
  const stageVisual = getBabyStageVisual(currentWeek, postData.totalDays);

  const stageCssVars = {
    '--head-x': stageVisual.headX,
    '--head-y': stageVisual.headY,
    '--pivot-x': stageVisual.pivotX,
    '--pivot-y': stageVisual.pivotY,
    ...(stageVisual.bodyRx ? { '--body-rx': stageVisual.bodyRx } : {}),
    ...(stageVisual.bodyRy ? { '--body-ry': stageVisual.bodyRy } : {}),
    ...(stageVisual.headRx ? { '--head-rx': stageVisual.headRx } : {}),
    ...(stageVisual.headRy ? { '--head-ry': stageVisual.headRy } : {}),
  } as React.CSSProperties;

  return (
    <section className="hover-lift bg-gradient-to-br from-[#F5EEFA] via-white to-[#FFF2E8] rounded-2xl sm:rounded-[32px] border border-[#EFE3EE] p-4 sm:p-7 shadow-[0_8px_30px_rgba(140,80,120,0.05)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-center">
        {/* Left Column (5 cols): Baby Illustration */}
        <div
          className="reveal-child lg:col-span-5 flex flex-col items-center text-center"
          style={{ '--reveal-order': 1 } as React.CSSProperties}
        >
          <div className="relative group flex items-center justify-center">
            {/* Deep purple ambient glow behind the baby */}
            <div className="B-glow absolute w-44 h-44 sm:w-64 sm:h-64 rounded-full bg-[#5B2A6E]/35 blur-2xl pointer-events-none" />

            <div
              style={stageCssVars}
              className="w-52 h-52 sm:w-72 sm:h-72 relative z-10 transition-transform duration-500 group-hover:scale-105"
            >
              {stageVisual.mode === 'breathe' ? (
                <>
                  {/* Still Swaddled Newborn Base (ZZZ region masked out) */}
                  <Image
                    src={stageVisual.src}
                    alt={`Baby ${babyName} at Week ${activeMilestone.week} - ${activeMilestone.title}`}
                    fill
                    sizes="(max-width: 640px) 224px, 336px"
                    className="object-contain baby-zzz-base-mask"
                    priority
                    unoptimized
                  />

                  {/* Floating ZZZ Layer */}
                  <Image
                    src={stageVisual.src}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="(max-width: 640px) 224px, 336px"
                    className="object-contain baby-zzz-only-mask animate-baby-zzz pointer-events-none"
                    priority
                    unoptimized
                  />
                </>
              ) : (
                <>
                  {/* Base Body Layer (head center softly masked to prevent ghosting) */}
                  <Image
                    src={stageVisual.src}
                    alt={`Baby ${babyName} at Week ${activeMilestone.week} - ${activeMilestone.title}`}
                    fill
                    sizes="(max-width: 640px) 224px, 336px"
                    className="object-contain baby-body-mask"
                    priority
                    unoptimized
                  />

                  {/* Animated Head / Limbs Layer */}
                  <Image
                    src={stageVisual.src}
                    alt=""
                    aria-hidden="true"
                    fill
                    sizes="(max-width: 640px) 224px, 336px"
                    className={`object-contain baby-head-mask pointer-events-none ${
                      stageVisual.mode === 'limbs' ? 'animate-baby-limbs' : 'animate-baby-head'
                    }`}
                    priority
                    unoptimized
                  />
                </>
              )}
            </div>

            {/* Week / 1st Birthday Badge overlay */}
            {isOneYearOrOlder ? (
              <button
                type="button"
                onClick={() => setShowBirthdayModal(true)}
                className="absolute top-0 right-1 sm:right-2 z-20 bg-gradient-to-r from-[#9E4875] to-[#DF6385] hover:opacity-95 text-white px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold shadow-md flex items-center gap-1 cursor-pointer transition-opacity"
              >
                <Cake className="w-3 h-3" />
                <span>1 Year Old!</span>
              </button>
            ) : (
              <div className="absolute top-0 right-1 sm:right-2 z-20 bg-[#9E4875] text-white px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[10px] sm:text-xs font-bold shadow-md flex items-center gap-1">
                <Sparkles className="w-3 h-3 fill-current" />
                <span>Week {activeMilestone.week}</span>
              </div>
            )}
          </div>
        </div>

        {/* Right Column (7 cols): Physical Metrics & Developmental Stage */}
        <div className="lg:col-span-7 min-w-0 space-y-3.5 sm:space-y-4">
          <div
            className="reveal-child flex flex-wrap items-center justify-between gap-2 border-b border-[#F2E5F1] pb-2.5 sm:pb-3"
            style={{ '--reveal-order': 2 } as React.CSSProperties}
          >
            <div>
              <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-[#9E4875]">
                MONTH {activeMilestone.month} · {activeMilestone.category} DEVELOPMENT
              </span>
              <h2 className="font-serif text-xl sm:text-3xl font-normal text-[#2A162B] leading-tight">
                {activeMilestone.title}
              </h2>
            </div>

            {/* Unit Toggle: Metric (default) first, then Imperial */}
            <div className="flex items-center bg-[#F7EDF5] p-0.5 rounded-full border border-[#EBE0EC] text-[10px] sm:text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setUnitSystem('metric')}
                className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full transition-all cursor-pointer ${
                  unitSystem === 'metric'
                    ? 'bg-white text-[#9E4875] shadow-2xs'
                    : 'text-[#876888] hover:text-[#2A162B]'
                }`}
              >
                cm / kg
              </button>
              <button
                type="button"
                onClick={() => setUnitSystem('imperial')}
                className={`px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-full transition-all cursor-pointer ${
                  unitSystem === 'imperial'
                    ? 'bg-white text-[#9E4875] shadow-2xs'
                    : 'text-[#876888] hover:text-[#2A162B]'
                }`}
              >
                in / lbs
              </button>
            </div>
          </div>

          {/* Baby Size Measurements Cards (Weight & Length) */}
          <div
            className="reveal-child grid grid-cols-2 gap-2.5 sm:gap-3"
            style={{ '--reveal-order': 3 } as React.CSSProperties}
          >
            {/* Stat 1: Weight */}
            <div className="bg-white/75 backdrop-blur-xs rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-white/80 text-center space-y-0.5 sm:space-y-1 shadow-2xs">
              <div className="flex items-center justify-center gap-1 text-[9px] sm:text-[10px] font-semibold text-[#8A6A8A]">
                <Scale className="w-3.5 h-3.5 text-[#9E4875]" />
                <span>Weight</span>
              </div>
              <div className="font-serif text-base sm:text-xl font-bold text-[#2A162B]">
                {displayWeight}
              </div>
              <div className="text-[9px] sm:text-[10px] font-bold text-[#9E4875]">
                {ordinal(weightPct)} %ile
              </div>
            </div>

            {/* Stat 2: Length */}
            <div className="bg-white/75 backdrop-blur-xs rounded-xl sm:rounded-2xl p-2.5 sm:p-3.5 border border-white/80 text-center space-y-0.5 sm:space-y-1 shadow-2xs">
              <div className="flex items-center justify-center gap-1 text-[9px] sm:text-[10px] font-semibold text-[#8A6A8A]">
                <Ruler className="w-3.5 h-3.5 text-[#9E4875]" />
                <span>Length</span>
              </div>
              <div className="font-serif text-base sm:text-xl font-bold text-[#2A162B]">
                {displayLength}
              </div>
              <div className="text-[9px] sm:text-[10px] font-bold text-[#9E4875]">
                {ordinal(lengthPct)} %ile
              </div>
            </div>
          </div>

          {/* Milestone Summary & Parent Insight */}
          <div
            className="reveal-child space-y-2 text-[11px] sm:text-sm text-[#5D4260] leading-relaxed"
            style={{ '--reveal-order': 4 } as React.CSSProperties}
          >
            <p>{activeMilestone.summary}</p>
            <div className="p-2.5 sm:p-3 rounded-xl sm:rounded-2xl bg-[#FFF6EE] border border-[#FBE3D4] flex items-start gap-2 sm:gap-2.5 text-[11px] sm:text-xs text-[#7A4B29]">
              <Heart className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D96B27] shrink-0 mt-0.5 fill-current" />
              <p>
                <strong className="text-[#8F3E15]">Parent tip:</strong> {activeMilestone.parentTip}
              </p>
            </div>
          </div>

          {/* Dynamic 1st Year Journey Progress Bar */}
          <div
            className="reveal-child space-y-1.5 pt-0.5 sm:pt-1"
            style={{ '--reveal-order': 5 } as React.CSSProperties}
          >
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-[10px] sm:text-[11px] font-semibold text-[#7E6181]">
              <span>1st Year Journey ({babyName})</span>
              <span>
                Week {currentWeek} of 52 · {postData.totalDays} Days ({Math.round((currentWeek / 52) * 100)}%)
              </span>
            </div>
            <div className="w-full bg-[#EFE2EE] h-2 rounded-full overflow-hidden">
              <div
                className="bg-gradient-to-r from-[#C26296] to-[#9E4875] h-full rounded-full transition-all duration-700"
                style={{ width: `${(currentWeek / 52) * 100}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* 1st Birthday Celebration Modal */}
      {showBirthdayModal && (
        <ModalPortal>
          <div
            onClick={dismissBirthdayModal}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-3 sm:p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl sm:rounded-[32px] max-w-md w-full overflow-hidden border border-[#ECE0EC] shadow-2xl animate-in zoom-in-95 duration-200"
            >
              {/* Celebratory Gradient Top */}
              <div className="relative bg-gradient-to-br from-[#FFE8DE] via-[#FCE4EF] to-[#F5EEFA] px-6 pt-6 pb-4 text-center">
                <button
                  type="button"
                  onClick={dismissBirthdayModal}
                  aria-label="Close celebration dialog"
                  className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-white/80 hover:bg-white text-[#6B466D] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>

                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-[#F2E5F1] text-[10px] font-bold uppercase tracking-wider text-[#9E4875] shadow-2xs mb-3">
                  <Cake className="w-3.5 h-3.5" />
                  <span>First Year Milestone Complete</span>
                </div>

                <div className="relative w-36 h-36 mx-auto">
                  <div className="absolute inset-2 rounded-full bg-[#DF6385]/20 blur-xl pointer-events-none" />
                  <Image
                    src="/images/baby-stages/12month.png"
                    alt={`${babyName} turns 1 year old`}
                    fill
                    sizes="144px"
                    className="object-contain relative z-10 animate-gentle-float"
                    unoptimized
                  />
                </div>
              </div>

              {/* Message & Actions */}
              <div className="p-6 text-center space-y-4">
                <div className="space-y-1.5">
                  <h3 className="font-serif text-2xl sm:text-3xl font-bold text-[#2A162B] leading-tight">
                    Happy 1st Birthday, {babyName}!
                  </h3>
                  <p className="text-xs sm:text-sm text-[#6E5070] leading-relaxed">
                    365 days of love, midnight feeds, tiny breakthroughs, and your own incredible postpartum journey,{' '}
                    <strong className="text-[#4C3053]">{motherName}</strong>. You both made it through the entire first year!
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <button
                    type="button"
                    onClick={fireBirthdayConfetti}
                    className="flex-1 py-2.5 px-4 rounded-full bg-[#F5EAF3] hover:bg-[#EBDCE9] text-[#5C3E60] font-bold text-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#9E4875]" />
                    <span>Celebrate Again</span>
                  </button>
                  <button
                    type="button"
                    onClick={dismissBirthdayModal}
                    className="flex-1 py-2.5 px-4 rounded-full bg-[#9E4875] hover:bg-[#863B62] text-white font-bold text-xs shadow-sm transition-colors cursor-pointer"
                  >
                    Continue Journey
                  </button>
                </div>
              </div>
            </div>
          </div>
          <canvas
            ref={confettiCanvasRef}
            aria-hidden="true"
            className="fixed inset-0 w-full h-full pointer-events-none z-[100]"
          />
        </ModalPortal>
      )}
    </section>
  );
}
