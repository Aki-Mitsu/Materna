import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

export async function DELETE() {
  try {
    const supabase = await createServerSupabaseClient();
    if (!supabase) {
      return NextResponse.json({ error: 'Backend not configured' }, { status: 503 });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const db = supabase as any;
    const deleteResults = await Promise.all([
      db.from('baby_logs').delete().eq('user_id', user.id),
      db.from('maternal_mood_logs').delete().eq('user_id', user.id),
      db.from('maternal_recovery_logs').delete().eq('user_id', user.id),
      db.from('growth_measurements').delete().eq('user_id', user.id),
    ]);

    const firstDeleteError = deleteResults.find((r) => r?.error)?.error;
    if (firstDeleteError) {
      console.error(
        'Delete user logs error:',
        firstDeleteError.code ?? 'DB_ERROR',
        firstDeleteError.message ?? 'Unknown error'
      );
      return NextResponse.json({ error: 'Failed to delete user data' }, { status: 500 });
    }

    const todayDate = new Date().toISOString().split('T')[0];
    const { error: profileError } = await db
      .from('profiles')
      .update({
        full_name: 'Mama',
        baby_name: 'Baby',
        baby_birth_date: todayDate,
        completed_milestones: [],
        favorite_tracks: [],
        primary_focus: [],
        baby_weight_lbs: null,
        baby_length_in: null,
        last_wake_at: null,
        baby_sleeping_since: null,
        onboarded: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (profileError) {
      console.error(
        'Reset profile error:',
        profileError.code ?? 'DB_ERROR',
        profileError.message ?? 'Unknown error'
      );
      return NextResponse.json({ error: 'Failed to reset user profile' }, { status: 500 });
    }

    return NextResponse.json(
      { success: true },
      { headers: { 'Cache-Control': 'no-store, private' } }
    );
  } catch (error) {
    console.error('Delete user data error:', error instanceof Error ? error.message : 'Unexpected error');
    return NextResponse.json({ error: 'Failed to delete user data' }, { status: 500 });
  }
}

