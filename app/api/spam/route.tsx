import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function isAuthorized(req: NextRequest): boolean {
  const adminSecret = process.env.ADMIN_API_KEY;
  if (!adminSecret) return false;
  return req.headers.get('x-admin-key') === adminSecret;
}

function unauthorizedResponse() {
  return NextResponse.json(
    { success: false, message: 'Admin key tidak valid atau tidak ditemukan.' },
    { status: 401 }
  );
}

function getSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    throw new Error('Supabase environment variables belum diatur.');
  }

  return createClient(url, key);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse();

  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('channel_templates')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data: data ?? [] });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Kesalahan server';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse();

  try {
    const body = await req.json();
    const channelId = String(body.channel_id ?? '').trim();
    const label = String(body.label ?? '').trim() || 'Tanpa Label';
    const author = String(body.author ?? '').trim() || 'Admin';
    const messageText = String(body.message_text ?? '').trim();

    if (!channelId || !messageText) {
      return NextResponse.json(
        { success: false, message: 'Channel ID dan isi text wajib diisi.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('channel_templates')
      .insert({
        channel_id: channelId,
        label,
        author,
        message_text: messageText,
        is_active: true,
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Kesalahan server';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse();

  try {
    const body = await req.json();
    const id = String(body.id ?? '').trim();

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'ID data wajib disertakan.' },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (typeof body.channel_id === 'string') {
      updates.channel_id = body.channel_id.trim();
    }
    if (typeof body.label === 'string') {
      updates.label = body.label.trim() || 'Tanpa Label';
    }
    if (typeof body.author === 'string') {
      updates.author = body.author.trim() || 'Admin';
    }
    if (typeof body.message_text === 'string') {
      updates.message_text = body.message_text.trim();
    }
    if (typeof body.is_active === 'boolean') {
      updates.is_active = body.is_active;
    }

    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from('channel_templates')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, data });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Kesalahan server';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorizedResponse();

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id')?.trim();

    if (!id) {
      return NextResponse.json(
        { success: false, message: 'ID data wajib disertakan.' },
        { status: 400 }
      );
    }

    const supabase = getSupabaseClient();
    const { error } = await supabase
      .from('channel_templates')
      .delete()
      .eq('id', id);

    if (error) {
      return NextResponse.json(
        { success: false, message: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Kesalahan server';
    return NextResponse.json({ success: false, message }, { status: 500 });
  }
}