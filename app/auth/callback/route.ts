import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

function getSafeRedirectUrl(rawNext: string | null, origin: string): string {
  if (!rawNext || !rawNext.startsWith('/') || rawNext.startsWith('//') || rawNext.startsWith('/\\')) {
    return `${origin}/`;
  }
  try {
    const resolved = new URL(rawNext, origin);
    if (resolved.origin !== origin) {
      return `${origin}/`;
    }
    return resolved.toString();
  } catch {
    return `${origin}/`;
  }
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const redirectTarget = getSafeRedirectUrl(searchParams.get('next'), origin);

  if (code) {
    const supabase = await createServerSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        // Send brand-new users directly to /onboarding so the home dashboard never flashes
        if (redirectTarget === `${origin}/`) {
          const {
            data: { user },
          } = await supabase.auth.getUser();
          if (user) {
            const db = supabase as any;
            const { data: profile } = await db
              .from('profiles')
              .select('onboarded')
              .eq('id', user.id)
              .maybeSingle();
            if (!profile?.onboarded) {
              return NextResponse.redirect(`${origin}/onboarding`);
            }
          }
        }
        return NextResponse.redirect(redirectTarget);
      }
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}

