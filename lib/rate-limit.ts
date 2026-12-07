// lib/rate-limit.ts
// Pembatas permintaan per kunci (mis. "chat:<ip>") dengan batas memori ketat (FIFO/LRU sederhana).
const JENDELA_MS = 60_000;
export const MAKS_KUNCI_MEMORI = 5000;

const hits = new Map<string, number[]>();

export function terlaluBanyak(kunci: string, batas = 15): boolean {
  const now = Date.now();
  const kunciAman = kunci.slice(0, 120);
  const riwayat = (hits.get(kunciAman) ?? []).filter((t) => now - t < JENDELA_MS);
  riwayat.push(now);

  // Perbarui urutan penyisipan Map (LRU ringan)
  hits.delete(kunciAman);
  hits.set(kunciAman, riwayat);

  if (hits.size > MAKS_KUNCI_MEMORI) {
    hits.forEach((v, k) => {
      if (v.every((t) => now - t >= JENDELA_MS)) hits.delete(k);
    });
    // Pengaman keras: jika masih penuh akibat banjir IP palsu dalam <60 detik, buang entri tertua
    while (hits.size > MAKS_KUNCI_MEMORI) {
      const tertua = hits.keys().next().value;
      if (tertua === undefined) break;
      hits.delete(tertua);
    }
  }

  return riwayat.length > batas;
}

export function ambilIp(req: Request): string {
  // Prioritaskan header tepercaya dari reverse-proxy / CDN sebelum x-forwarded-for umum
  const tepercaya =
    req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ||
    req.headers.get('cf-connecting-ip')?.trim() ||
    req.headers.get('x-real-ip')?.trim();
  if (tepercaya) return tepercaya.slice(0, 64);

  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    // Ambil hop paling kanan yang ditambahkan proxy terdekat agar header kiri buatan klien tidak mudah dipalsukan
    const daftar = xff
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (daftar.length > 0) return daftar[daftar.length - 1].slice(0, 64);
  }

  return 'tak-dikenal';
}

/** Khusus pengujian otomatis: mengosongkan state memori rate-limiter. */
export function resetRateLimit(): void {
  hits.clear();
}

/** Khusus pengujian otomatis: melihat jumlah kunci aktif di memori. */
export function ukuranMemoriRateLimit(): number {
  return hits.size;
}