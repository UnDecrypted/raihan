import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const getRandomDelayMs = (minMs: number, maxMs: number) =>
  Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs;

function isCronAuthorized(req: NextRequest): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) return false;

  const authHeader = req.headers.get('authorization');
  return authHeader === `Bearer ${cronSecret}`;
}

export async function GET(req: NextRequest) {
  if (!isCronAuthorized(req)) {
    return NextResponse.json(
      { success: false, message: 'Forbidden: cron access only.' },
      { status: 403 }
    );
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    return NextResponse.json(
      { success: false, message: 'Missing Supabase environment variables.' },
      { status: 500 }
    );
  }

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const { data, error } = await supabase
    .from('channel_templates')
    .select('author, channel_id, message_text')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 }
    );
  }

  const rows = data ?? [];
  const minDelayMs = 1000;
  const maxDelayMs = 3000;
  const items: string[] = [];

  try {
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const author = row.author;
      const channelId = row.channel_id;
      const text = row.message_text;

      const url = `https://discord.com/api/v9/channels/${channelId}/messages`;

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: author,
        },
        body: JSON.stringify({ content: text }),
      });

      const rawText = await response.text();
      let responseJson: Record<string, unknown> | null = null;

      try {
        responseJson = rawText
          ? (JSON.parse(rawText) as Record<string, unknown>)
          : null;
      } catch {
        responseJson = null;
      }

      if (!response.ok) {
        const apiMessage =
          typeof responseJson?.message === 'string'
            ? responseJson.message
            : rawText || response.statusText;

        throw new Error(
          `Channel ${channelId} gagal (HTTP ${response.status}): ${apiMessage} | detail: ${JSON.stringify(responseJson)}`
        );
      }

      items.push(`Channel ${channelId} berhasil dikirim.`);

      if (i < rows.length - 1) {
        const delayMs = getRandomDelayMs(minDelayMs, maxDelayMs);
        await sleep(delayMs);
      }
    }

    return NextResponse.json({
      success: true,
      data: items,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Terjadi kesalahan saat mengirim pesan.';
    console.error('Send messages error:', message);

    return NextResponse.json(
      { success: false, message },
      { status: 500 }
    );
  }
}