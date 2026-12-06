import React from 'react';
import Link from 'next/link';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { getSimpelSdmLayanan } from '@/lib/actions';
import { isValidHttpUrl } from '@/lib/simpel-sdm';

export const dynamic = 'force-dynamic';

export default async function SIMPELSDMPage() {
  const dataLayananKemenag = await getSimpelSdmLayanan();

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans flex flex-col justify-between selection:bg-[#005a2b] selection:text-white">
      <Navbar />

      <div className="flex-1">
        <header className="bg-gradient-to-r from-[#004d25] via-[#005a2b] to-[#046a38] text-white shadow-md border-b-2 border-emerald-800">
          {/* Baris Identitas Satker */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 border-b border-emerald-700/50 flex flex-wrap items-center justify-between text-xs text-emerald-100 gap-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-white tracking-wider uppercase">
                Kementerian Agama Republik Indonesia
              </span>
              <span className="text-emerald-400">|</span>
              <span className="text-emerald-100">Kantor Kota Parepare</span>
            </div>
            <div className="flex items-center gap-4 text-[11px] text-emerald-200">
              <span className="flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400"></span>
                Subbagian Tata Usaha
              </span>
              <span>Jam Layanan: 08.00 - 15.00 WITA</span>
            </div>
          </div>

          {/* Banner Judul Resmi */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12">
            <nav className="flex items-center gap-2 text-xs text-emerald-200 mb-4" aria-label="Breadcrumb">
              <Link href="/" className="hover:text-white transition-colors">
                Beranda
              </Link>
              <svg className="w-3.5 h-3.5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
              <span className="text-white font-medium">SIMPEL SDM</span>
            </nav>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <span className="inline-block px-3 py-1 text-[11px] font-bold tracking-wider uppercase rounded-full bg-emerald-950/70 border border-emerald-400/30 text-emerald-200 mb-3">
                  Sistem Pelayanan Informasi Manajemen Pelayanan Sumber Daya Manusia
                </span>
                <h1 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-white tracking-tight">
                  Katalog Layanan Manajemen Kepegawaian
                </h1>
                <p className="mt-3 text-sm text-emerald-50 max-w-3xl leading-relaxed">
                  Pintu pelayanan digital terpadu untuk pengusulan kenaikan pangkat, ijazah, perizinan cuti, pelaporan kinerja bulanan, dan administrasi aparatur sipil negara di lingkungan Kantor Kementerian Agama Kota Parepare.
                </p>
              </div>

              {/* Box Info Bebas Biaya */}
              <div className="shrink-0 bg-white text-slate-800 border border-emerald-200 rounded-xl p-4 text-xs max-w-xs shadow-lg">
                <div className="font-bold text-[#005a2b] flex items-center gap-1.5 mb-1.5 text-[12px]">
                  <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  Maklumat Pelayanan Publik
                </div>
                <p className="text-slate-600 leading-relaxed text-[11.5px]">
                  Seluruh pengurusan berkas kepegawaian dilaksanakan secara transparan dan <strong className="text-slate-900 font-semibold">Bebas Biaya (Rp0 / Tanpa Pungli)</strong>.
                </p>
              </div>
            </div>
          </div>
        </header>

        <section className="bg-white border-b border-slate-200 py-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-slate-700">
              <div className="flex items-start gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="w-6 h-6 rounded-full bg-[#005a2b] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                  1
                </span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Pelajari Syarat Panduan</h4>
                  <p className="text-[11.5px] text-slate-500 mt-0.5">
                    Unduh file PDF panduan dan format berkas resmi melalui tombol Google Drive.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="w-6 h-6 rounded-full bg-[#005a2b] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                  2
                </span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Lengkapi Dokumen Valid</h4>
                  <p className="text-[11.5px] text-slate-500 mt-0.5">
                    Siapkan dokumen scan asli bertandatangan atasan (Kamad / Kepala KUA / Kasi).
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <span className="w-6 h-6 rounded-full bg-[#005a2b] text-white flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                  3
                </span>
                <div>
                  <h4 className="text-xs font-bold text-slate-900">Kirim Berkas Daring</h4>
                  <p className="text-[11.5px] text-slate-500 mt-0.5">
                    Isi data dan unggah berkas melalui Google Form resmi Subbag TU Kemenag Parepare.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
          {dataLayananKemenag.map((kelompok) => (
            <section key={kelompok.huruf} className="space-y-5">
              <div className="border-b-2 border-slate-200 pb-3 flex items-baseline justify-between">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded bg-[#005a2b] text-white flex items-center justify-center text-xs font-bold">
                      {kelompok.huruf}
                    </span>
                    {kelompok.judul}
                  </h2>
                  <p className="text-xs text-slate-500 mt-1 pl-9">
                    {kelompok.subjudul}
                  </p>
                </div>
                <span className="text-xs text-slate-400 hidden sm:inline">
                  {kelompok.layanan.length} Layanan
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {kelompok.layanan.map((item) => {
                  const hasValidPanduan = isValidHttpUrl(item.urlPanduan);
                  const hasValidFormulir = Boolean(
                    item.urlFormulir && isValidHttpUrl(item.urlFormulir)
                  );

                  return (
                    <article
                      key={item.kodeLayanan}
                      className="bg-white rounded-lg border border-slate-200 shadow-sm hover:border-[#005a2b]/40 hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
                    >
                      <div className="p-5">
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="text-[11px] font-mono font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                            {item.kodeLayanan}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-600 border border-slate-200 px-2 py-0.5 rounded-full bg-slate-50">
                            Sasaran: {item.sasaran}
                          </span>
                        </div>

                        <h3 className="text-base font-bold text-slate-900 leading-snug mb-2">
                          {item.nama}
                        </h3>

                        <p className="text-xs text-slate-600 leading-relaxed text-justify">
                          {item.deskripsi}
                        </p>
                      </div>

                      <div className={`p-3 bg-slate-50 border-t border-slate-100 ${hasValidFormulir ? 'grid grid-cols-2 gap-2' : 'flex'}`}>
                        {hasValidPanduan && (
                          <a
                            href={item.urlPanduan}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-semibold ${
                              hasValidFormulir
                                ? 'text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 hover:text-slate-900'
                                : 'w-full text-white bg-[#005a2b] hover:bg-[#074723] shadow-xs'
                            } transition-colors text-center`}
                            title={item.labelPanduan}
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span className="truncate">{item.labelPanduan}</span>
                          </a>
                        )}

                        {hasValidFormulir && item.urlFormulir && (
                          <a
                            href={item.urlFormulir}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded text-xs font-semibold text-white bg-[#005a2b] hover:bg-[#074723] transition-colors shadow-2xs text-center"
                            title={item.labelFormulir || 'Formulir Pengajuan'}
                          >
                            <svg className="w-3.5 h-3.5 text-emerald-200 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                            </svg>
                            <span className="truncate">{item.labelFormulir || 'Formulir Pengajuan'}</span>
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}

          <div className="bg-white border-l-4 border-[#005a2b] border-y border-r border-slate-200 rounded-r-lg p-5 sm:p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#005a2b]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Pusat Bantuan & Verifikasi Berkas Kepegawaian
              </h4>
              <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
                Berkas usulan yang masuk melalui formulir daring akan diverifikasi secara berkala oleh Tim Analis Kepegawaian Subbagian Tata Usaha Kantor Kemenag Kota Parepare. Untuk konfirmasi kendala teknis atau status usulan mendesak, silakan hubungi Meja Layanan PTSP Kemenag Parepare pada hari dinas (Senin - Jumat).
              </p>
            </div>
            <Link
              href="/kontak"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-semibold tracking-wide transition-colors shrink-0"
            >
              Kontak Layanan
            </Link>
          </div>
        </main>
      </div>

      <Footer />
    </div>
  );
}