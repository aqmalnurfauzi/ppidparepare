// app/api/chat/route.ts
import { NextResponse, after } from 'next/server';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AMBANG_JAWAB, bangunIndeks, cariKecocokan, jawab, sensorPii, type Indeks, type KbItem } from '@/lib/chatbot';
import { ambilIp, terlaluBanyak } from '@/lib/rate-limit';
import fallbackKb from '@/data/chatbot-faq.json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAKS_PANJANG = 300;
const MAKS_BYTES_BODY = 4096; // tolak payload raksasa sebelum JSON.parse
const CACHE_MS = 5 * 60_000; // basis pengetahuan dimuat ulang tiap 5 menit
const BATAS_DB_MS = 3000; // jika Supabase lebih lambat dari ini, pakai data cadangan

// Pencatatan interaksi ke Supabase. Matikan sementara dengan CHATBOT_LOG=off di .env.local
const LOG_AKTIF = process.env.CHATBOT_LOG !== 'off';

let klienSupabase: SupabaseClient | null | undefined;
function ambilSupabase(): SupabaseClient | null {
  if (klienSupabase !== undefined) return klienSupabase;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  klienSupabase = url && key ? createClient(url, key) : null;
  return klienSupabase;
}

/** Membatasi waktu tunggu query Supabase agar chatbot tidak ikut macet saat database tidak terjangkau. */
function batasWaktu<T>(p: PromiseLike<T>, ms = BATAS_DB_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const habis = new Promise<never>((_, tolak) => {
    timer = setTimeout(() => tolak(new Error('Supabase tidak merespons')), ms);
  });
  return Promise.race([Promise.resolve(p), habis]).finally(() => clearTimeout(timer));
}

// ---------------------------------------------------------------------------
// Basis pengetahuan: tabel chatbot_kb + tabel faqs (FAQ di website). Cadangan: data/chatbot-faq.json
// ---------------------------------------------------------------------------
type BarisKb = { id: number; kategori: string | null; pertanyaan_variasi: string[] | null; jawaban_variasi: string[] | null };
type BarisFaq = { id: number; question: string | null; answer: string | null };

let cache: { indeks: Indeks; kedaluwarsa: number; sumber: 'supabase' | 'lokal' } | null = null;

function dariJsonLokal(): KbItem[] {
  return (fallbackKb as { id: number; kategori: string; pertanyaan_variasi: string[]; jawaban_variasi: string[] }[]).map((r) => ({
    id: `lokal-${r.id}`,
    kategori: r.kategori,
    pertanyaan: r.pertanyaan_variasi,
    jawaban: r.jawaban_variasi,
  }));
}

async function ambilIndeks(): Promise<{ indeks: Indeks; sumber: 'supabase' | 'lokal' }> {
  if (cache && cache.kedaluwarsa > Date.now()) return { indeks: cache.indeks, sumber: cache.sumber };

  const db = ambilSupabase();
  let items: KbItem[] = [];
  let sumber: 'supabase' | 'lokal' = 'lokal';

  const lokal = dariJsonLokal();

  if (db) {
    try {
      const { data, error } = await batasWaktu(
        db.from('chatbot_kb').select('id,kategori,pertanyaan_variasi,jawaban_variasi').eq('aktif', true),
      );
      if (!error && data) {
        const dariDb = (data as BarisKb[])
          .filter((r) => r.pertanyaan_variasi?.length && r.jawaban_variasi?.length)
          .map((r) => ({
            id: `kb-${r.id}`,
            kategori: r.kategori || 'Umum',
            pertanyaan: r.pertanyaan_variasi as string[],
            jawaban: r.jawaban_variasi as string[],
          }));
        // Gunakan data Supabase hanya jika sudah disinkronkan (>= jumlah topik lokal terbaru).
        // Bila tabel chatbot_kb di Supabase masih berisi 19 topik lama, otomatis pakai 32 topik terbaru dari JSON lokal.
        if (dariDb.length >= lokal.length) {
          items = dariDb;
          sumber = 'supabase';
        } else if (dariDb.length > 0) {
          console.warn(
            `[chatbot] Tabel chatbot_kb di Supabase masih berisi ${dariDb.length} topik (< ${lokal.length} topik terbaru). Menggunakan data/chatbot-faq.json. Jalankan db/chatbot.sql di Supabase SQL Editor untuk menyinkronkan database.`,
          );
        }
      }
    } catch (e) {
      console.error('chatbot_kb gagal dimuat:', e);
    }
  }
  if (items.length === 0) items = lokal;

  // FAQ website ikut menjadi pengetahuan tambahan hanya jika topiknya belum tercakup di chatbot_kb.
  if (db) {
    try {
      const indeksDasar = bangunIndeks(items);
      const { data, error } = await batasWaktu(db.from('faqs').select('id,question,answer'));
      if (!error && data) {
        for (const r of data as BarisFaq[]) {
          if (r.question && r.answer) {
            const cocok = cariKecocokan(indeksDasar, r.question, 1)[0];
            if (!cocok || cocok.skor < AMBANG_JAWAB) {
              items.push({ id: `faq-${r.id}`, kategori: 'FAQ', pertanyaan: [r.question], jawaban: [r.answer] });
            }
          }
        }
      }
    } catch (e) {
      console.error('faqs gagal dimuat:', e);
    }
  }

  const indeks = bangunIndeks(items);
  cache = { indeks, kedaluwarsa: Date.now() + CACHE_MS, sumber };
  return { indeks, sumber };
}

// GET /api/chat -> cek cepat apakah rute hidup (buka alamat ini langsung di browser)
export async function GET() {
  try {
    const { indeks, sumber } = await ambilIndeks();
    return NextResponse.json({
      ok: true,
      sumber,
      jumlah_topik: indeks.items.length,
      jumlah_variasi: indeks.dokumen.length,
      pencatatan: LOG_AKTIF && Boolean(ambilSupabase()),
    });
  } catch (e) {
    return NextResponse.json(
      { ok: false, error: process.env.NODE_ENV === 'production' ? 'gagal memuat basis pengetahuan' : String(e) },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const mulai = performance.now();

  if (terlaluBanyak(`chat:${ambilIp(req)}`, 15)) {
    return NextResponse.json(
      { balasan: 'Terlalu banyak permintaan. Mohon tunggu sebentar lalu coba kembali.', status: 'fallback', kategori: '', aksi: [], saran: [] },
      { status: 429, headers: { 'Retry-After': '60', 'Cache-Control': 'no-store' } },
    );
  }

  const panjangHeader = Number(req.headers.get('content-length') ?? '0');
  if (panjangHeader > MAKS_BYTES_BODY) {
    return NextResponse.json(
      { balasan: `Ukuran permintaan melebihi batas wajar.`, status: 'fallback', kategori: '', aksi: [], saran: [] },
      { status: 413, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  let pesan = '';
  try {
    const teksMentah = await req.text();
    if (teksMentah.length > MAKS_BYTES_BODY) {
      return NextResponse.json(
        { balasan: `Ukuran permintaan melebihi batas wajar.`, status: 'fallback', kategori: '', aksi: [], saran: [] },
        { status: 413, headers: { 'Cache-Control': 'no-store' } },
      );
    }
    const body = JSON.parse(teksMentah);
    pesan = typeof body?.pesan === 'string' ? body.pesan.trim() : '';
  } catch {
    // body bukan JSON valid -> ditangani di bawah
  }

  if (!pesan) {
    return NextResponse.json(
      { balasan: 'Silakan masukkan pertanyaan Anda.', status: 'fallback', kategori: '', aksi: [], saran: [] },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }
  if (pesan.length > MAKS_PANJANG) {
    return NextResponse.json(
      { balasan: `Pertanyaan terlalu panjang (maksimal ${MAKS_PANJANG} karakter). Mohon dipersingkat.`, status: 'fallback', kategori: '', aksi: [] as never[], saran: [] },
      { status: 400, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  const { indeks } = await ambilIndeks();
  const hasil = jawab(indeks, pesan);
  const id = crypto.randomUUID(); // dipakai klien untuk mengaitkan umpan balik 👍/👎
  const durasi = Math.round(performance.now() - mulai); // waktu proses sistem (ms)

  // Catat interaksi dengan menyamarkan PII (NIK, telepon, email, ID tiket) terlebih dahulu
  const db = ambilSupabase();
  if (LOG_AKTIF && db) {
    const pesanAman = sensorPii(pesan).slice(0, MAKS_PANJANG);
    after(async () => {
      try {
        await db.from('chatbot_interaksi').insert({
          id,
          pesan: pesanAman,
          status: hasil.status,
          kategori: hasil.kategori || null,
          skor: Number(hasil.skor.toFixed(3)),
          durasi_ms: durasi,
        });
      } catch (e) {
        console.error('chatbot_interaksi gagal ditulis:', e);
      }
    });
  }

  // Skor kemiripan sengaja tidak dikirim ke klien.
  return NextResponse.json(
    {
      id,
      balasan: hasil.balasan,
      status: hasil.status,
      kategori: hasil.kategori,
      aksi: hasil.aksi,
      saran: hasil.saran,
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}