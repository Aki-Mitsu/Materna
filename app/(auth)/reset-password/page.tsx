'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Lock,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { createClient, isSupabaseConfigured } from '@/lib/supabase/client';
import { LotusIcon } from '@/components/shared/LotusIcon';

type SessionStatus = 'checking' | 'ready' | 'invalid';

export default function ResetPasswordPage() {
  const router = useRouter();
  const [sessionStatus, setSessionStatus] = useState<SessionStatus>(() =>
    isSupabaseConfigured ? 'checking' : 'invalid'
  );
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) return;

    let isMounted = true;

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!isMounted) return;
      if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && session)) {
        setSessionStatus('ready');
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!isMounted) return;
      setSessionStatus(user ? 'ready' : 'invalid');
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (password.length < 8) {
      setErrorMsg('Please choose a password with at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match. Please re-enter them.');
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      setErrorMsg('Authentication service is temporarily unavailable. Please try again later.');
      return;
    }

    setIsLoading(true);

    try {
      const { error } = await supabase.auth.updateUser({ password });

      if (error) {
        const msg = (error.message || '').toLowerCase();
        if (msg.includes('different from the old') || msg.includes('same_password')) {
          setErrorMsg('Your new password must be different from your previous password.');
        } else if (msg.includes('weak') || msg.includes('least')) {
          setErrorMsg('Please choose a stronger password with at least 8 characters.');
        } else {
          setErrorMsg('Unable to update your password. Your reset link may have expired.');
        }
        setIsLoading(false);
        return;
      }

      // Sign out the recovery session so the user establishes a fresh session with their new password
      await supabase.auth.signOut();
      setSuccessMsg('Password updated! Redirecting you to sign in...');
      router.replace('/login?reset=success');
    } catch {
      setErrorMsg('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F3F7] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md sm:max-w-lg bg-white rounded-[32px] p-6 sm:p-10 border border-[#EFE3EE] shadow-[0_10px_35px_rgba(140,80,120,0.06)] space-y-5 animate-in fade-in zoom-in-95 duration-200">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex w-14 h-14 rounded-full bg-[#F5EAF4] text-[#7B4C7A] items-center justify-center shadow-xs mx-auto border border-[#EFE1ED]">
            <LotusIcon className="w-8 h-8" />
          </div>
          <h1 className="font-serif text-3xl font-bold text-[#2A162B] tracking-tight">
            Set New Password
          </h1>
          <p className="text-xs text-[#7A617D] max-w-xs mx-auto">
            Choose a strong new password to secure your Materna sanctuary.
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-[#FFF2F5] border border-[#FAD4DE] text-xs text-[#9E2B4B] flex items-start gap-2.5"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C93B63]" />
            <span className="leading-relaxed">{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            className="p-3.5 rounded-2xl bg-[#F0F9F3] border border-[#CDEBD6] text-xs text-[#23633B] flex items-start gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#2E7D32]" />
            <span className="leading-relaxed">{successMsg}</span>
          </div>
        )}

        {sessionStatus === 'checking' && (
          <div className="py-6 text-center text-xs text-[#7A617D]">
            Verifying your password reset link...
          </div>
        )}

        {sessionStatus === 'invalid' && (
          <div className="space-y-4">
            <div
              role="alert"
              className="p-4 rounded-2xl bg-[#FFF2F5] border border-[#FAD4DE] text-xs text-[#9E2B4B] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#C93B63]" />
              <span className="leading-relaxed">
                This password reset link is invalid or has expired. Please request a new reset link from the sign-in page.
              </span>
            </div>
            <Link
              href="/login"
              className="w-full py-3.5 px-4 rounded-full bg-[#9E4875] hover:bg-[#8B3B64] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Sign In</span>
            </Link>
          </div>
        )}

        {sessionStatus === 'ready' && (
          <form onSubmit={handleResetSubmit} className="space-y-3.5">
            <div>
              <label htmlFor="new-password" className="text-xs font-bold text-[#5B3F5D] block mb-1">
                New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A78FA8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  required
                  className="w-full pl-10 pr-10 py-3 rounded-2xl bg-[#FAF5FA] border border-[#ECE0EB] text-xs text-[#2A162B] placeholder:text-[#A78FA8] focus:outline-hidden focus:ring-1 focus:ring-[#9E4875]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A78FA8] hover:text-[#5B3F5D] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="mt-1 text-[10px] text-[#8E7590]">
                Use at least 8 characters. Passphrases are welcome.
              </p>
            </div>

            <div>
              <label htmlFor="confirm-password" className="text-xs font-bold text-[#5B3F5D] block mb-1">
                Confirm New Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#A78FA8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[#FAF5FA] border border-[#ECE0EB] text-xs text-[#2A162B] placeholder:text-[#A78FA8] focus:outline-hidden focus:ring-1 focus:ring-[#9E4875]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3.5 px-4 rounded-full bg-[#9E4875] hover:bg-[#8B3B64] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed"
            >
              <span>{isLoading ? 'Updating...' : 'Update Password'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="text-center pt-1">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#785E7A] hover:text-[#9E4875] transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </Link>
            </div>
          </form>
        )}

        {/* Privacy Note */}
        <div className="flex items-center justify-center gap-1.5 text-[10px] text-[#937895]">
          <ShieldCheck className="w-3.5 h-3.5 text-[#9E4875]" />
          <span>Encrypted RLS-protected maternal health data</span>
        </div>
      </div>
    </div>
  );
}
