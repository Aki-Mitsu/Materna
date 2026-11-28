'use client';

import React, { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { LotusIcon } from './LotusIcon';

interface SanctuaryLoaderProps {
  mode?: 'initializing' | 'welcome';
  motherName?: string;
  babyName?: string;
  postpartumWeeks?: number;
}

export function SanctuaryLoader({
  mode = 'initializing',
  motherName = 'Mama',
  babyName = 'Baby',
  postpartumWeeks = 1,
}: SanctuaryLoaderProps) {
  const [completedSteps, setCompletedSteps] = useState<number>(0);

  useEffect(() => {
    if (mode !== 'welcome') return;

    const t1 = setTimeout(() => setCompletedSteps(1), 380);
    const t2 = setTimeout(() => setCompletedSteps(2), 920);
    const t3 = setTimeout(() => setCompletedSteps(3), 2150);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [mode]);

  const steps = [
    `Saving ${babyName || 'Baby'}’s growth baseline`,
    `Calibrating Week ${postpartumWeeks} wake windows`,
    'Tailoring your postpartum recovery',
  ];

  return (
    <div className="min-h-screen w-full bg-gradient-to-br from-[#F5EEFA] via-[#F8F3F7] to-[#FFF2E8] flex flex-col items-center justify-center p-6 animate-in fade-in duration-500">
      <div className="w-full max-w-sm flex flex-col items-center text-center space-y-6">
        {/* Breathing Halo + Bigger Materna Lotus */}
        <div className="relative flex items-center justify-center w-36 h-36 sm:w-40 sm:h-40">
          {/* Outer soft peach-rose halo */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-[#F8D0DF]/45 to-[#EADBFA]/55 blur-md animate-sanctuary-breathe pointer-events-none" />
          {/* Middle delicate ring */}
          <div className="absolute inset-3 rounded-full border border-[#E5BED6]/60 bg-white/40 animate-sanctuary-breathe-delayed pointer-events-none" />
          {/* Frosted glass medallion */}
          <div className="relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-white/90 backdrop-blur-md border border-[#EFE3EE] shadow-[0_12px_36px_rgba(158,72,117,0.14)] flex items-center justify-center animate-gentle-float">
            <LotusIcon className="w-16 h-16 sm:w-20 sm:h-20" />
          </div>
        </div>

        {mode === 'welcome' ? (
          <>
            <div className="space-y-1.5 animate-in fade-in slide-in-from-bottom-2 duration-500">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#9E4875]">
                MATERNA SANCTUARY
              </p>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#2A162B] leading-snug">
                Preparing your sanctuary, {motherName || 'Mama'}…
              </h2>
              <p className="text-xs sm:text-sm text-[#7A617D]">
                Personalizing {babyName || 'Baby'}’s Week {postpartumWeeks} experience
              </p>
            </div>

            {/* Animated Personalization Checklist */}
            <div className="w-full space-y-2.5 pt-1">
              {steps.map((label, idx) => {
                const isDone = completedSteps > idx;
                return (
                  <div
                    key={label}
                    className={`flex items-center gap-3 px-4 py-2.5 rounded-2xl border transition-all duration-500 ${
                      isDone
                        ? 'bg-white/95 border-[#CDEBD6] shadow-2xs translate-y-0 opacity-100'
                        : 'bg-white/55 border-[#EFE3EE] translate-y-0.5 opacity-65'
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 ${
                        isDone
                          ? 'bg-[#E7F3EB] text-[#2E7D32] scale-100'
                          : 'bg-[#F3E7F2] text-[#9E4875] scale-90'
                      }`}
                    >
                      {isDone ? (
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#9E4875] animate-ping" />
                      )}
                    </span>
                    <span
                      className={`text-xs font-semibold text-left transition-colors duration-300 ${
                        isDone ? 'text-[#2A162B]' : 'text-[#7A617D]'
                      }`}
                    >
                      {label}
                    </span>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="space-y-1">
            <h2 className="font-serif text-xl font-bold text-[#2A162B]">Materna</h2>
            <p className="text-xs text-[#7A617D]">Opening your sanctuary…</p>
          </div>
        )}
      </div>
    </div>
  );
}
