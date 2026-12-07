// app/api/chat/feedback/route.ts
// Menerima umpan balik 👍 (1) / 👎 (-1) untuk satu jawaban chatbot.
import { NextResponse, after } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { ambilIp, terlaluBanyak } from '@/lib/rate-limit';

export const runtime = 'nodejs';

const LOG_AKTIF = process.env.CHATBOT_LOG !== 'off';
const MAKS_BYTES_BODY = 1024;
const POLA_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let klienSupabase: SupabaseClient | null | undefined;
function ambilSupabase(): SupabaseClient | null {
  if (klienSupabase !== undefined) return klienSupabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  klienSupabase = url && key ? createClient(url, key) : null;
  return klienSupabase;
}

export async function POST(req: Request) {
  if (terlaluBanyak(`fb:${ambilIp(req)}`, 30)) {
    return NextResponse.json({ ok: false }, { status: 429, headers: { 'Retry-After': '60' } });
  }

  const panjangHeader = Number(req.headers.get('content-length') ?? '0');
  if (panjangHeader > MAKS_BYTES_BODY) {
    return NextResponse.json({ ok: false }, { status: 413 });
  }

  let id = '';
  let nilai = 0;
  try {
    const teksMentah = await req.text();
    if (teksMentah.length > MAKS_BYTES_BODY) {
      return NextResponse.json({ ok: false }, { status: 413 });
    }
    const body = JSON.parse(teksMentah);
    id = typeof body?.id === 'string' ? body.id : '';
    nilai = Number(body?.nilai);
  } catch {
    // body bukan JSON valid -> ditolak di bawah
  }

  if (!POLA_UUID.test(id) || (nilai !== 1 && nilai !== -1)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const db = ambilSupabase();
  if (LOG_AKTIF && db) {
    after(async () => {
      try {
        // Satu suara per interaksi (kolom interaksi_id bersifat unik di database)
        await db.from('chatbot_umpan_balik').insert({ interaksi_id: id, nilai });
      } catch (e) {
        console.error('chatbot_umpan_balik gagal ditulis:', e);
      }
    });
  }

  return NextResponse.json({ ok: true });
}