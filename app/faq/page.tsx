'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ChevronDown, MessageCircleQuestion, MapPin, Phone, Mail, Clock, Search } from 'lucide-react';
import { getFAQs } from '@/lib/actions';
import faqSpreadsheet from '@/data/chatbot-faq.json';

type ItemFaq = {
  id: string | number;
  kategori: string;
  question: string;
  answer: string;
};

const JUDUL_PERTANYAAN_RESMI: Record<number, string> = {
  1: 'Apa syarat dan prosedur pengajuan permohonan informasi publik di PPID Kemenag Kota Parepare?',
  2: 'Berapa lama jangka waktu pemrosesan permohonan informasi publik di PPID?',
  3: 'Berapa biaya layanan permohonan informasi publik di PPID Kemenag?',
  4: 'Bagaimana tahapan pengajuan keberatan dan sengketa informasi publik?',
  5: 'Apa saja klasifikasi informasi yang dikecualikan (tidak dapat diakses publik)?',
  6: 'Apa saja persyaratan pendaftaran nikah di Kantor Urusan Agama (KUA) / SIMKAH?',
  7: 'Berapa tarif resmi pencatatan nikah di dalam maupun di luar Kantor KUA?',
  8: 'Bagaimana persyaratan pengurusan Surat Rekomendasi Nikah (numpang nikah)?',
  9: 'Bagaimana cara mengurus Duplikat Buku Nikah yang hilang atau rusak?',
  10: 'Bagaimana prosedur dan alur permohonan Pengukuran Arah Kiblat Masjid/Mushollah?',
  11: 'Apakah layanan pendaftaran Haji dan Umrah masih ditangani di Kantor Kemenag Kota Parepare?',
  12: 'Bagaimana alur pengajuan Izin Pendirian / Operasional Madrasah atau RA baru?',
  13: 'Bagaimana prosedur pengajuan Ampra Tunjangan Profesi Guru (TPG) & Insentif Guru Non-PNS?',
  14: 'Apakah layanan Sertifikasi Halal (SEHATI / BPJPH) masih diurus di Kantor Kemenag?',
  15: 'Bagaimana syarat dan alur penerbitan Rekomendasi Pendirian Rumah Ibadah / Masjid?',
  16: 'Kapan jadwal dan jam operasional pelayanan PTSP & PPID Kemenag Kota Parepare?',
  17: 'Bagaimana saluran dan alur pelayanan pengaduan masyarakat di Kemenag Kota Parepare?',
  18: 'Di mana alamat dan kontak resmi Kantor Kementerian Agama Kota Parepare?',
  19: 'Apa itu layanan kepegawaian SIMPEL SDM, sasaran pengguna (PNS/PPPK), dan status formulirnya?',
  20: 'Bagaimana layanan Kenaikan Pangkat, Gelar, Izin Belajar, Pensiun, dan Satyalancana pada SIMPEL SDM?',
  21: 'Bagaimana layanan rutin kepegawaian SIMPEL SDM (Blanko Cuti, LCKB, Lupa Absen Pusaka, & Penilaian Kinerja 2026)?',
  22: 'Bagaimana layanan Konsultasi Teknis Kepegawaian, Perbaikan Data ASN, Simpeg5, dan Survei SKM pada SIMPEL SDM?',
  23: 'Bagaimana alur penerbitan Izin Operasional (IJOP) Pondok Pesantren dan Sertifikat Nomor Statistik Lembaga?',
  24: 'Bagaimana cara mengurus Rekomendasi Proposal Bantuan Pondok Pesantren & Pencairan Dana BOS PKPPS?',
  25: 'Bagaimana alur Pelaksanaan Ujian dan Distribusi Nomor Ijazah Madrasah Diniyah Takmiliyah (MDT)?',
  26: 'Bagaimana syarat dan alur penerbitan Surat Keterangan Terdaftar (SKT) Masjid & Majelis Taklim?',
  27: 'Bagaimana prosedur Permohonan Permintaan Rohaniwan untuk pengambilan sumpah/pelantikan?',
  28: 'Bagaimana prosedur penerbitan Surat Rekomendasi Bantuan Lembaga Keagamaan di Seksi Bimas Islam?',
  29: 'Bagaimana alur Pengusulan Persertifikatan Tanah Wakaf melalui Penyelenggara Zakat dan Wakaf (Penzawa)?',
  30: 'Bagaimana syarat dan alur Pembuatan Akun SIAGA bagi Guru Pendidikan Agama Islam (PAI)?',
  31: 'Bagaimana prosedur Pemutakhiran Data EMIS PAI bagi Guru dan Pengawas PAI?',
  32: 'Bagaimana alur fasilitasi Sertifikasi Guru PAI (PNS & Non-PNS) melalui aplikasi SIAGA?',
};

const PERTANYAAN_BAWAAN_LAMA = new Set([
  'apa itu ppid?',
  'siapa saja yang berhak memohon informasi publik?',
  'berapa lama proses pelayanan informasi publik?',
  'apakah ada biaya untuk mendapatkan informasi?',
]);

const POLA_URL = /(https?:\/\/[^\s)]+|(?:simkah4\.kemenag\.go\.id|bpjph\.halal\.go\.id|ptsp\.halal\.go\.id|wbs\.kemenag\.go\.id|lapor\.go\.id|skm\.go\.id)(?:\/[^\s)]*)?)/gi;

function renderJawabanDenganTautan(teks: string) {
  const bagian = teks.split(POLA_URL);
  return bagian.map((potong, idx) => {
    if (!potong) return null;
    if (/^(https?:\/\/|(?:simkah4\.kemenag\.go\.id|bpjph\.halal\.go\.id|ptsp\.halal\.go\.id|wbs\.kemenag\.go\.id|lapor\.go\.id|skm\.go\.id))/i.test(potong)) {
      const bersih = potong.replace(/[.,;:!?]+$/, '');
      const sisa = potong.slice(bersih.length);
      const href = /^https?:\/\//i.test(bersih) ? bersih : `https://${bersih}`;
      return (
        <span key={idx}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-medium text-emerald-700 underline decoration-emerald-500/60 underline-offset-2 hover:text-emerald-800 dark:text-emerald-400 dark:hover:text-emerald-300"
          >
            {bersih}
          </a>
          {sisa}
        </span>
      );
    }
    return potong;
  });
}

const FAQ_TERVERIFIKASI: ItemFaq[] = (
  faqSpreadsheet as { id: number; kategori: string; pertanyaan_variasi: string[]; jawaban_variasi: string[] }[]
).map((item) => ({
  id: `kb-${item.id}`,
  kategori: item.kategori,
  question: JUDUL_PERTANYAAN_RESMI[item.id] ?? item.pertanyaan_variasi[0] ?? 'Pertanyaan Layanan',
  answer: item.jawaban_variasi[0] ?? '',
}));

export default function FAQPage() {
  const [openId, setOpenId] = useState<string | number | null>(FAQ_TERVERIFIKASI[0]?.id ?? null);
  const [tambahanFaqs, setTambahanFaqs] = useState<ItemFaq[]>([]);
  const [cari, setCari] = useState('');
  const [kategoriAktif, setKategoriAktif] = useState('Semua');

  useEffect(() => {
    async function loadData() {
      try {
        const data = await getFAQs();
        if (Array.isArray(data)) {
          const kustom = data
            .filter(
              (r: { question?: string; answer?: string }) =>
                r?.question && r?.answer && !PERTANYAAN_BAWAAN_LAMA.has(r.question.trim().toLowerCase()),
            )
            .map((r: { id: number; question: string; answer: string }) => ({
              id: `db-${r.id}`,
              kategori: 'Umum',
              question: r.question,
              answer: r.answer,
            }));
          setTambahanFaqs(kustom);
        }
      } catch {
        // Tetap tampilkan 32 FAQ terverifikasi
      }
    }
    loadData();
  }, []);

  const semuaFaq = useMemo(() => [...FAQ_TERVERIFIKASI, ...tambahanFaqs], [tambahanFaqs]);

  const daftarKategori = useMemo(() => {
    const unik = Array.from(new Set(semuaFaq.map((f) => f.kategori)));
    return ['Semua', ...unik];
  }, [semuaFaq]);

  const faqTersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return semuaFaq.filter((f) => {
      const cocokKategori = kategoriAktif === 'Semua' || f.kategori === kategoriAktif;
      if (!cocokKategori) return false;
      if (!q) return true;
      return (
        f.question.toLowerCase().includes(q) ||
        f.answer.toLowerCase().includes(q) ||
        f.kategori.toLowerCase().includes(q)
      );
    });
  }, [semuaFaq, kategoriAktif, cari]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 transition-colors duration-300 selection:bg-emerald-200 dark:selection:bg-emerald-900/50">
      <Navbar />

      {/* Hero Section */}
      <section className="relative bg-emerald-700 dark:bg-slate-900 bg-gradient-to-br from-emerald-800 to-emerald-600 dark:from-slate-900 dark:to-slate-950 text-white overflow-hidden transition-colors duration-500 py-16 md:py-24">
        <div className="absolute inset-0 opacity-10 dark:opacity-5" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '32px 32px' }}></div>
        <div className="max-w-4xl mx-auto px-4 relative z-10 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <h2 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-4">FAQ & Layanan Informasi</h2>
            <p className="text-lg text-emerald-100 dark:text-slate-400 max-w-2xl mx-auto">
              Daftar lengkap 32 topik tanya jawab resmi seputar PPID, KUA, Pendidikan Madrasah, PAI, PD Pontren, Bimas Islam, Zakat & Wakaf, serta Kepegawaian (SIMPEL SDM).
            </p>
          </motion.div>
        </div>
      </section>

      {/* Main Content Area */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid lg:grid-cols-5 gap-12 items-start">
          {/* FAQ Accordion (Takes up 3/5 width on large screens) */}
          <div className="lg:col-span-3 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-3">
                <div className="bg-emerald-100 dark:bg-emerald-900/40 p-3 rounded-xl text-emerald-600 dark:text-emerald-400">
                  <MessageCircleQuestion className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-2xl font-extrabold text-slate-800 dark:text-white">Pertanyaan Sering Diajukan</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Menampilkan {faqTersaring.length} dari {semuaFaq.length} topik terverifikasi
                  </p>
                </div>
              </div>
            </div>

            {/* Pencarian & Filter Kategori */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari layanan, syarat nikah, SIMPEL SDM, SIAGA, wakaf..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 pl-11 pr-4 py-3 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
                {daftarKategori.map((kat) => {
                  const aktif = kategoriAktif === kat;
                  return (
                    <button
                      key={kat}
                      type="button"
                      onClick={() => setKategoriAktif(kat)}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        aktif
                          ? 'bg-emerald-600 text-white shadow-sm'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 hover:border-emerald-300'
                      }`}
                    >
                      {kat}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4">
              {faqTersaring.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Tidak ditemukan topik FAQ yang cocok dengan kata kunci pencarian Anda.
                </div>
              ) : (
                faqTersaring.map((faq) => {
                  const isOpen = openId === faq.id;
                  return (
                    <div
                      key={faq.id}
                      className={`bg-white dark:bg-slate-900 border rounded-2xl overflow-hidden transition-all duration-300 ${
                        isOpen
                          ? 'border-emerald-300 dark:border-emerald-700 shadow-md shadow-emerald-100 dark:shadow-none'
                          : 'border-slate-200 dark:border-slate-800 hover:border-emerald-200 dark:hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenId(isOpen ? null : faq.id)}
                        className="w-full text-left px-6 py-5 flex items-start justify-between gap-4 focus:outline-none"
                      >
                        <div className="space-y-1.5 pr-2">
                          <span className="inline-block rounded-md bg-emerald-50 dark:bg-emerald-900/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                            {faq.kategori}
                          </span>
                          <p
                            className={`font-bold leading-snug ${
                              isOpen ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {faq.question}
                          </p>
                        </div>
                        <ChevronDown
                          className={`w-5 h-5 mt-1 shrink-0 transition-transform duration-300 ${
                            isOpen ? 'rotate-180 text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                      </button>

                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.25 }}
                            className="overflow-hidden"
                          >
                            <div className="px-6 pb-6 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300 leading-relaxed border-t border-slate-100 dark:border-slate-800/50 pt-4 mx-6">
                              {renderJawabanDenganTautan(faq.answer)}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Contact Information (Takes up 2/5 width) */}
          <div className="lg:col-span-2 space-y-6 lg:sticky lg:top-24">
            <div className="bg-white dark:bg-slate-900 rounded-3xl p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h3 className="text-xl font-bold text-slate-800 dark:text-white mb-6 border-b border-slate-100 dark:border-slate-800 pb-4">
                Hubungi Kami
              </h3>

              <ul className="space-y-6">
                <li className="flex gap-4">
                  <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center shrink-0">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1">Alamat Kantor</h4>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                      Jl. Jenderal Sudirman No. 31, Kota Parepare, Sulawesi Selatan
                    </p>
                  </div>
                </li>

                <li className="flex gap-4">
                  <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center shrink-0">
                    <Phone className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1">Telepon / WhatsApp</h4>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                      (0421) 21133
                      <br />
                      +62 811 411 2345 (WA Only)
                    </p>
                  </div>
                </li>

                <li className="flex gap-4">
                  <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center shrink-0">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1">Email</h4>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                      kemenagparepare@kemenag.go.id
                      <br />
                      ppid.parepare@gmail.com
                    </p>
                  </div>
                </li>

                <li className="flex gap-4">
                  <div className="w-12 h-12 bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-800 dark:text-slate-200 text-sm mb-1">Jam Layanan PTSP & PPID</h4>
                    <p className="text-slate-600 dark:text-slate-400 text-sm leading-relaxed">
                      Senin - Kamis: 07.30 - 16.00 WITA
                      <br />
                      Jumat: 07.30 - 16.30 WITA
                      <br />
                      Sabtu, Minggu & Libur Nasional: Tutup
                    </p>
                  </div>
                </li>
              </ul>
            </div>

            {/* Map Embed */}
            <div className="bg-slate-200 dark:bg-slate-800 rounded-3xl h-64 border border-slate-300 dark:border-slate-700 overflow-hidden relative shadow-sm">
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3979.6468498059086!2d119.62678687497496!3d-4.011666695961614!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x2d95b0b2e81134fb%3A0xe74d11bbbfce8db1!2sKementerian%20Agama%20Kota%20Parepare!5e0!3m2!1sen!2sid!4v1700000000000!5m2!1sen!2sid"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen={false}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                title="Peta Lokasi Kemenag Parepare"
                className="absolute inset-0"
              ></iframe>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
