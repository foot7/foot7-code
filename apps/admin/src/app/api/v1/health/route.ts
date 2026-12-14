import { NextResponse } from 'next/server';
import { getRedis } from '@/lib/cache';
import { hasSupabaseEnv } from '@/lib/supabase';

export async function GET() {
  return NextResponse.json({
    status: 'ok',
    service: 'foot7-edge-gateway',
    supabaseConfigured: hasSupabaseEnv(),
    redisConfigured: Boolean(getRedis()),
    timestamp: new Date().toISOString()
  });
}
