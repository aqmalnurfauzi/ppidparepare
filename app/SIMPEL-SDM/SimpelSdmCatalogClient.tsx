'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import {
  isValidHttpUrl,
  type KelompokLayananSimpelSdm,
  type SasaranLayanan,
} from '@/lib/simpel-sdm';

/* =========================================================
   KONSTANTA, HELPER, IKON
   ========================================================= */
type Peran = 'Semua' | 'PNS' | 'PPPK' | 'Masyarakat';

const DAFTAR_PERAN: { nilai: Peran; label: string }[] = [
  { nilai: 'Semua', label: 'Semua' },
  { nilai: 'PNS', label: 'PNS' },
  { nilai: 'PPPK', label: 'PPPK' },
  { nilai: 'Masyarakat', label: 'Masyarakat Umum' },
];

const LANGKAH = [
  { no: 1, judul: 'Baca panduan', teks: 'Unduh panduan dan siapkan syarat berkas.' },
  { no: 2, judul: 'Siapkan dokumen', teks: 'Scan dokumen asli yang telah ditandatangani atasan.' },
  { no: 3, judul: 'Kirim daring', teks: 'Isi formulir dan unggah berkas. Tanpa biaya.' },
];

const TICKER = [
  'Dimanapun',
  'Pengajuan Online 24 Jam',
  'Gadget Apapun',
  'PPID',
  'Kemenag Parepare',
  'Bebas Biaya',
  'Online',
];

function cocokPeran(sasaran: SasaranLayanan, peran: Peran) {
  if (peran === 'Semua') return true;
  if (peran === 'Masyarakat') return sasaran === 'Seluruh Masyarakat';
  if (sasaran === 'Seluruh ASN') return true;
  return sasaran.includes(peran);
}

const formulirDitutup = (url?: string) => !!url && url.includes('closedform');

const IconCari = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" />
  </svg>
);
const IconBerkas = () => (
  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
  </svg>
);
const IconPanah = () => (
  <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 12h14m-6-6l6 6-6 6" />
  </svg>
);

/* CSS untuk teks berjalan (berhenti saat di-hover, mati jika pengguna
   memilih "kurangi animasi" di perangkatnya) */
const TICKER_CSS = `
  @keyframes simpel-ticker { from { transform: translateX(0); } to { transform: translateX(-50%); } }
  .simpel-ticker-track { display: flex; width: max-content; animation: simpel-ticker 35s linear infinite; }
  .simpel-ticker-wrap:hover .simpel-ticker-track { animation-play-state: paused; }
  @media (prefers-reduced-motion: reduce) { .simpel-ticker-track { animation: none; } }
`;

interface SimpelSdmCatalogClientProps {
  initialData: KelompokLayananSimpelSdm[];
}

export function SimpelSdmCatalogClient({ initialData }: SimpelSdmCatalogClientProps) {
  const [kata, setKata] = useState('');
  const [peran, setPeran] = useState<Peran>('Semua');
  const [kelompokAktif, setKelompokAktif] = useState<string>('Semua');

  const totalLayanan = useMemo(
    () => initialData.reduce((n, k) => n + k.layanan.length, 0),
    [initialData]
  );

  const hasil = useMemo(() => {
    const q = kata.trim().toLowerCase();
    return initialData
      .filter((k) => kelompokAktif === 'Semua' || k.huruf === kelompokAktif)
      .map((k) => ({
        ...k,
        layanan: k.layanan.filter(
          (l) =>
            cocokPeran(l.sasaran, peran) &&
            (!q ||
              l.nama.toLowerCase().includes(q) ||
              l.deskripsi.toLowerCase().includes(q) ||
              l.kodeLayanan.toLowerCase().includes(q))
        ),
      }))
      .filter((k) => k.layanan.length > 0);
  }, [initialData, kata, peran, kelompokAktif]);

  const jumlahHasil = hasil.reduce((n, k) => n + k.layanan.length, 0);

  /* chip di area gelap (hero) */
  const chipHero = (aktif: boolean) =>
    `px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#fdd847] ${
      aktif
        ? 'bg-[#fdd847] border-[#fdd847] text-slate-900'
        : 'bg-white/10 border-white/30 text-white hover:bg-white/20'
    }`;

  /* chip di area terang (tab kelompok) */
  const chip = (aktif: boolean) =>
    `px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6e66] ${
      aktif
        ? 'bg-[#0b6e66] border-[#0b6e66] text-white'
        : 'bg-white border-slate-300 text-slate-700 hover:border-[#0b6e66] hover:text-[#0b6e66] dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:border-teal-400 dark:hover:text-teal-300'
    }`;

  const tombolUtama =
    'bg-[#0b6e66] hover:bg-[#095a54] text-white dark:bg-teal-600 dark:hover:bg-teal-500';

  return (
    <div className="min-h-screen flex flex-col bg-[#f3f3f3] dark:bg-slate-950 text-slate-800 dark:text-slate-100 font-sans selection:bg-[#0b6e66] selection:text-white transition-colors duration-200">
      <style>{TICKER_CSS}</style>
      <Navbar />

      <div className="flex-1">
        {/* ============ HERO ============ */}
        <header className="relative overflow-hidden text-white bg-gradient-to-br from-[#4d7a87] via-[#3d6674] to-[#2d5260] dark:from-[#233f49] dark:via-[#1d3640] dark:to-[#162b33]">
          {/* Hiasan: cincin besar seperti kaca pembesar pada contoh */}
          <div aria-hidden className="pointer-events-none absolute -left-28 -top-24 h-[26rem] w-[26rem] rounded-full border-[18px] border-slate-900/20" />
          <div aria-hidden className="pointer-events-none absolute -left-10 top-0 h-[18rem] w-[18rem] rounded-full bg-white/5" />
          <div aria-hidden className="pointer-events-none absolute -right-24 -bottom-32 h-80 w-80 rounded-full bg-black/10" />

          <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 md:py-16 text-center">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-white drop-shadow-sm">
              SIMPEL SDM
            </h1>

            <p className="mt-3 text-sm sm:text-base font-semibold text-white/90 max-w-2xl mx-auto leading-relaxed">
              Sistem Pelayanan Informasi Manajemen Pelayanan Sumber Daya Manusia
            </p>

            <span className="mt-5 inline-block max-w-full px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium text-slate-900 bg-[#fde6dd] border border-[#f08a6b]">
              Layanan Kenaikan Pangkat, Pensiun, Cuti, Kinerja, dan Administrasi Kepegawaian
            </span>

            <p className="mt-4 text-xs sm:text-sm font-medium uppercase tracking-wide text-white/90">
              Subbagian Tata Usaha | Kementrian Agama Kota Parepare
            </p>

            {/* Pencarian */}
            <div className="mt-8 relative max-w-2xl mx-auto text-left">
              <span className="absolute inset-y-0 left-5 flex items-center text-slate-400 pointer-events-none">
                <IconCari />
              </span>
              <input
                type="search"
                value={kata}
                onChange={(e) => setKata(e.target.value)}
                placeholder="Cari layanan, mis. kenaikan pangkat, pensiun, cuti…"
                aria-label="Cari layanan"
                className="w-full py-3.5 pl-12 pr-5 rounded-full bg-white text-slate-900 border border-transparent text-base placeholder:text-slate-400 shadow-lg shadow-black/10 focus:outline-none focus:ring-4 focus:ring-[#fdd847]/50 transition"
              />
            </div>

            {/* Peran */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <span className="text-sm text-white/80 mr-1">Saya adalah:</span>
              {DAFTAR_PERAN.map((p) => (
                <button
                  key={p.nilai}
                  type="button"
                  onClick={() => setPeran(p.nilai)}
                  aria-pressed={peran === p.nilai}
                  className={chipHero(peran === p.nilai)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* ============ PITA TEKS BERJALAN ============ */}
        <div
          className="simpel-ticker-wrap overflow-hidden bg-[#0b6e66] dark:bg-[#0a524c] text-white"
          role="marquee"
          aria-label="Keunggulan layanan"
        >
          <div className="simpel-ticker-track py-3.5">
            {[0, 1].map((salinan) => (
              <ul key={salinan} className="flex shrink-0 items-center gap-10 pr-10" aria-hidden={salinan === 1}>
                {[...TICKER, ...TICKER].map((teks, i) => (
                  <li key={`${salinan}-${i}`} className="flex items-center gap-2 text-sm font-semibold whitespace-nowrap">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#fdd847]" />
                    {teks}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>

        {/* ============ ALUR 3 LANGKAH ============ */}
        <section aria-label="Alur pengajuan" className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <ol className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 grid gap-4 sm:grid-cols-3">
            {LANGKAH.map((l) => (
              <li key={l.no} className="flex items-start gap-3">
                <span className="w-7 h-7 shrink-0 rounded-full bg-[#fdd847] text-slate-900 text-sm font-bold flex items-center justify-center">
                  {l.no}
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{l.judul}</p>
                  <p className="text-sm text-slate-500 dark:text-slate-400 leading-snug">{l.teks}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* ============ KATALOG ============ */}
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
          {/* Tab kelompok */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Kelompok layanan">
              <button
                type="button"
                onClick={() => setKelompokAktif('Semua')}
                aria-pressed={kelompokAktif === 'Semua'}
                className={chip(kelompokAktif === 'Semua')}
              >
                Semua
              </button>
              {initialData.map((k) => (
                <button
                  key={k.huruf}
                  type="button"
                  onClick={() => setKelompokAktif(k.huruf)}
                  aria-pressed={kelompokAktif === k.huruf}
                  className={chip(kelompokAktif === k.huruf)}
                  title={k.judul}
                >
                  {k.huruf} · {k.judul.replace('Layanan ', '')}
                </button>
              ))}
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400" aria-live="polite">
              {jumlahHasil} dari {totalLayanan} layanan
            </p>
          </div>

          {/* Kosong */}
          {hasil.length === 0 && (
            <div className="text-center py-16 px-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
              <p className="font-semibold text-slate-800 dark:text-slate-100">Layanan tidak ditemukan</p>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Coba kata kunci lain, atau pilih &ldquo;Semua&rdquo; pada filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setKata('');
                  setPeran('Semua');
                  setKelompokAktif('Semua');
                }}
                className={`mt-4 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${tombolUtama}`}
              >
                Reset pencarian
              </button>
            </div>
          )}

          {/* Daftar layanan */}
          {hasil.map((kelompok) => (
            <section key={kelompok.huruf} aria-labelledby={`kel-${kelompok.huruf}`}>
              <div className="mb-4">
                <h2 id={`kel-${kelompok.huruf}`} className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {kelompok.judul}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">{kelompok.subjudul}</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {kelompok.layanan.map((item) => {
                  const hasValidFormulir = Boolean(
                    item.urlFormulir && isValidHttpUrl(item.urlFormulir)
                  );
                  const hasValidPanduan = isValidHttpUrl(item.urlPanduan);
                  const ditutup = formulirDitutup(item.urlFormulir);

                  return (
                    <article
                      key={item.kodeLayanan}
                      className="flex flex-col justify-between rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-[#0b6e66]/50 dark:hover:border-teal-500/50 hover:shadow-md transition"
                    >
                      <div className="p-5">
                        <div className="flex items-center gap-2 mb-3">
                          <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-teal-50 text-[#0b6e66] dark:bg-teal-900/40 dark:text-teal-300">
                            {item.kodeLayanan}
                          </span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                            {item.sasaran}
                          </span>
                          {ditutup && (
                            <span className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                              Formulir ditutup
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                          {item.nama}
                        </h3>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 leading-relaxed text-left">
                          {item.deskripsi}
                        </p>
                      </div>

                      <div className="px-5 pb-5 flex flex-col sm:flex-row gap-2">
                        {hasValidFormulir &&
                          item.urlFormulir &&
                          (ditutup ? (
                            <span
                              aria-disabled
                              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed"
                            >
                              Belum dibuka
                            </span>
                          ) : (
                            <a
                              href={item.urlFormulir}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={item.labelFormulir || 'Formulir Pengajuan'}
                              className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0b6e66] transition-colors ${tombolUtama}`}
                            >
                              Ajukan <IconPanah />
                            </a>
                          ))}

                        {hasValidPanduan ? (
                          <a
                            href={item.urlPanduan}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={item.labelPanduan}
                            className={
                              hasValidFormulir
                                ? 'flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-[#0b6e66] dark:text-teal-300 border border-[#0b6e66]/30 dark:border-teal-500/40 hover:bg-teal-50 dark:hover:bg-teal-900/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6e66] transition-colors'
                                : `flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0b6e66] transition-colors ${tombolUtama}`
                            }
                          >
                            <IconBerkas />
                            <span className="truncate">
                              {hasValidFormulir ? 'Panduan' : item.labelPanduan}
                            </span>
                          </a>
                        ) : (
                          <span
                            aria-disabled
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500 cursor-not-allowed"
                          >
                            <IconBerkas />
                            <span className="truncate">Panduan belum tersedia</span>
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          {/* ============ BANTUAN ============ */}
          <aside className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 border-l-4 border-l-[#fdd847] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h4 className="font-semibold text-slate-900 dark:text-slate-100">Butuh bantuan atau cek status usulan?</h4>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
                Berkas yang masuk diverifikasi secara berkala oleh Tim Analis Kepegawaian Subbagian Tata Usaha. Untuk kendala teknis atau usulan mendesak, hubungi Meja Layanan PTSP pada hari dinas (Senin–Kamis, 08.00–16.00 WITA. Jumat 08.30-16.30 WITA).
              </p>
            </div>
            <Link
              href="/kontak"
              className="shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-slate-900 bg-[#fdd847] hover:bg-[#f3c928] transition-colors"
            >
              Hubungi Layanan <IconPanah />
            </Link>
          </aside>
        </main>
      </div>

      <Footer />
    </div>
  );
}
