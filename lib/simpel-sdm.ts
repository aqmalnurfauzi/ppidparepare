export type SasaranLayanan =
  | 'PNS'
  | 'PNS & PPPK'
  | 'PPPK'
  | 'Seluruh ASN'
  | 'Seluruh Masyarakat';

export const SASARAN_LAYANAN_OPTIONS: SasaranLayanan[] = [
  'PNS',
  'PNS & PPPK',
  'PPPK',
  'Seluruh ASN',
  'Seluruh Masyarakat',
];

export interface LayananSimpelSdm {
  kodeLayanan: string;
  nama: string;
  sasaran: SasaranLayanan;
  deskripsi: string;
  labelPanduan: string;
  urlPanduan: string;
  labelFormulir?: string;
  urlFormulir?: string;
}

export interface KelompokLayananSimpelSdm {
  huruf: string;
  judul: string;
  subjudul: string;
  layanan: LayananSimpelSdm[];
}

export const SIMPEL_SDM_SECTION_ID = 'simpel_sdm_layanan';

const PLACEHOLDER_URL_PATTERN = /^GANTI_DENGAN_/i;

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || PLACEHOLDER_URL_PATTERN.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidSasaran(value: unknown): value is SasaranLayanan {
  return (
    typeof value === 'string' &&
    (SASARAN_LAYANAN_OPTIONS as string[]).includes(value)
  );
}

function sanitizeOptionalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || PLACEHOLDER_URL_PATTERN.test(trimmed)) return '';
  return trimmed;
}

export type ValidationResult =
  | { ok: true; data: KelompokLayananSimpelSdm[] }
  | { ok: false; error: string };

export function validateSimpelSdmCatalog(raw: unknown): ValidationResult {
  if (!Array.isArray(raw) || raw.length === 0) {
    return {
      ok: false,
      error: 'Minimal harus terdapat satu kelompok layanan SIMPEL SDM.',
    };
  }

  const seenCodes = new Set<string>();
  const normalizedGroups: KelompokLayananSimpelSdm[] = [];

  for (let gIdx = 0; gIdx < raw.length; gIdx++) {
    const group = raw[gIdx] as Record<string, unknown> | null;
    if (!group || typeof group !== 'object') {
      return { ok: false, error: `Format kelompok layanan ke-${gIdx + 1} tidak valid.` };
    }

    const huruf = typeof group.huruf === 'string' ? group.huruf.trim() : '';
    const judul = typeof group.judul === 'string' ? group.judul.trim() : '';
    const subjudul = typeof group.subjudul === 'string' ? group.subjudul.trim() : '';

    if (!huruf || huruf.length > 5) {
      return { ok: false, error: 'Kode huruf kelompok layanan wajib diisi (maks. 5 karakter).' };
    }
    if (judul.length < 2 || judul.length > 200) {
      return { ok: false, error: `Judul kelompok ${huruf} wajib diisi (2–200 karakter).` };
    }
    if (!Array.isArray(group.layanan)) {
      return { ok: false, error: `Daftar layanan pada kelompok ${huruf} tidak valid.` };
    }

    const normalizedItems: LayananSimpelSdm[] = [];

    for (let lIdx = 0; lIdx < group.layanan.length; lIdx++) {
      const item = group.layanan[lIdx] as Record<string, unknown> | null;
      if (!item || typeof item !== 'object') {
        return {
          ok: false,
          error: `Data layanan ke-${lIdx + 1} pada kelompok ${huruf} tidak valid.`,
        };
      }

      const kodeLayanan =
        typeof item.kodeLayanan === 'string' ? item.kodeLayanan.trim() : '';
      const nama = typeof item.nama === 'string' ? item.nama.trim() : '';
      const deskripsi =
        typeof item.deskripsi === 'string' ? item.deskripsi.trim() : '';
      const labelPanduan =
        typeof item.labelPanduan === 'string' ? item.labelPanduan.trim() : '';
      const urlPanduan = sanitizeOptionalUrl(item.urlPanduan);
      const urlFormulir = sanitizeOptionalUrl(item.urlFormulir);
      const labelFormulir =
        typeof item.labelFormulir === 'string' ? item.labelFormulir.trim() : '';

      if (!kodeLayanan || kodeLayanan.length > 20) {
        return {
          ok: false,
          error: `Kode layanan pada kelompok ${huruf} wajib diisi (maks. 20 karakter).`,
        };
      }

      const codeKey = kodeLayanan.toUpperCase();
      if (seenCodes.has(codeKey)) {
        return {
          ok: false,
          error: `Kode layanan "${kodeLayanan}" duplikat. Setiap layanan harus memiliki kode unik.`,
        };
      }
      seenCodes.add(codeKey);

      if (nama.length < 2 || nama.length > 200) {
        return {
          ok: false,
          error: `Nama layanan ${kodeLayanan} wajib diisi (2–200 karakter).`,
        };
      }

      if (!isValidSasaran(item.sasaran)) {
        return {
          ok: false,
          error: `Sasaran layanan ${kodeLayanan} tidak valid.`,
        };
      }

      if (deskripsi.length < 5 || deskripsi.length > 1000) {
        return {
          ok: false,
          error: `Deskripsi layanan ${kodeLayanan} wajib diisi (5–1000 karakter).`,
        };
      }

      if (urlPanduan && !isValidHttpUrl(urlPanduan)) {
        return {
          ok: false,
          error: `URL Panduan pada layanan ${kodeLayanan} tidak valid. Harus diawali http:// atau https://.`,
        };
      }

      if (urlFormulir && !isValidHttpUrl(urlFormulir)) {
        return {
          ok: false,
          error: `URL Pengajuan pada layanan ${kodeLayanan} tidak valid. Harus diawali http:// atau https://.`,
        };
      }

      normalizedItems.push({
        kodeLayanan,
        nama,
        sasaran: item.sasaran,
        deskripsi,
        labelPanduan: labelPanduan || 'Panduan & Syarat (PDF)',
        urlPanduan,
        ...(urlFormulir
          ? {
              labelFormulir: labelFormulir || 'Formulir Pengajuan',
              urlFormulir,
            }
          : {}),
      });
    }

    normalizedGroups.push({
      huruf,
      judul,
      subjudul,
      layanan: normalizedItems,
    });
  }

  return { ok: true, data: normalizedGroups };
}

export const DEFAULT_SIMPEL_SDM_LAYANAN: KelompokLayananSimpelSdm[] = [
  {
    huruf: 'A',
    judul: 'Layanan Pengembangan Karir dan Kepangkatan',
    subjudul:
      'Fasilitas kenaikan pangkat berkala, legalitas gelar akademik, tugas belajar, dan pensiun.',
    layanan: [
      {
        kodeLayanan: 'A.1',
        nama: 'Usul Kenaikan Pangkat (KP) PNS',
        sasaran: 'PNS',
        deskripsi:
          'Pengusulan berkas kenaikan pangkat reguler, pilihan struktural, dan jabatan fungsional periode BKN (Februari, April, Juni, Agustus, Oktober, Desember).',
        labelPanduan: 'SOP & Dokumen Syarat (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1G37xJ-4qX8EmyVhpTi9XRZcqHjaNoquD/view?usp=sharing',
        labelFormulir: 'Formulir Usul KP',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSdXgnO2XkjtP7b7pbjxxjLITXDVFC7Bv-PUOt4HyiqdCXCXLA/viewform',
      },
      {
        kodeLayanan: 'A.2',
        nama: 'Usul Kenaikan Jenjang Jabatan Fungsional',
        sasaran: 'PNS',
        deskripsi:
          'Pengajuan kenaikan jenjang jabatan bagi Pejabat Fungsional di lingkungan Kementerian Agama Kota Parepare yang telah memenuhi Angka Kredit (AK) yang disyaratkan dan lulus Uji Kompetensi.',
        labelPanduan: 'Format Berkas & Syarat (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/14i_gQmsER59yZ9b-4bUeAiOysogXJkdE/view?usp=sharing',
        labelFormulir: 'Formulir Kenaikan Jenjang',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSf3Kg0Y2GBxevEagh8YMsYzqam1G1bjAy1uTLWWPV4X1G_IlA/viewform',
      },
      {
        kodeLayanan: 'A.3',
        nama: 'Usul Pencantuman Gelar Akademik',
        sasaran: 'PNS',
        deskripsi:
          'Pengajuan pengesahan dan pencatatan gelar akademik (S1, S2, S3) yang diperoleh setelah pengangkatan pertama sebagai PNS pada pangkalan data kepegawaian.',
        labelPanduan: 'Format Berkas & Syarat (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1ydTXRVenjneNpilA8lFvjFlXHW0SsXnk/view?usp=sharing',
        labelFormulir: 'Formulir Usul Gelar',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLScMi2dBJM1NjitjmZE0UUr0-bji2cEj59EwF-rfS_wnEZMxyQ/viewform',
      },
      {
        kodeLayanan: 'A.4',
        nama: 'Usul Pencantuman Gelar Profesi',
        sasaran: 'PNS',
        deskripsi:
          'Pengusulan pencatatan gelar profesi resmi pendidik/fungsional (misal: Gr. / Guru Profesional) pada sistem informasi aparatur negara.',
        labelPanduan: 'SOP Dokumen Profesi (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1eWGlqYpaAkiBubL4LikmWEGtjgr9x5Am/view?usp=sharing',
        labelFormulir: 'Formulir Gelar Profesi',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLScWSY_OKbhM5H-oxqDmRJ3cQoGxRNB0eTMtP5XF1C_7bJgfTg/viewform?usp=dialog',
      },
      {
        kodeLayanan: 'A.5',
        nama: 'Usul Pensiun Pegawai Negeri Sipil',
        sasaran: 'PNS',
        deskripsi:
          'Pengajuan resmi penetapan surat keputusan pemberhentian dengan hak pensiun (Batas Usia Pensiun/BUP, Janda/Duda, atau Atas Permintaan Sendiri).',
        labelPanduan: 'Checklist Berkas Pensiun (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1xCP0zc2PkjGUXyYEIiSjm5svPTvIxjjb/view?usp=sharing',
        labelFormulir: 'Formulir Usul Pensiun',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSdoyPJhZuMBsOlUVtmasfVpqj-NOI9TqK5n4YDyp9KFe-MwXw/viewform',
      },
      {
        kodeLayanan: 'A.6',
        nama: 'Usul Surat Keterangan Memiliki Ijazah (SKMI)',
        sasaran: 'PNS',
        deskripsi:
          'Permohonan dokumen pengganti izin belajar bagi pegawai yang telah menyelesaikan pendidikan Strata-1 sebelum diangkat menjadi CPNS/PNS.',
        labelPanduan: 'Blanko & Ketentuan SKMI (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1cSiFDEayikiysmBdrFijnk-0at5IFfls/view?usp=sharing',
        labelFormulir: 'Formulir Usul SKMI',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSfYQM2Ds5rgKE_hmzzHAHB2pDnwN3I5Jdz-0CT37dkNruQYfg/viewform',
      },
      {
        kodeLayanan: 'A.7',
        nama: 'Usul Tugas Belajar & Izin Belajar',
        sasaran: 'PNS',
        deskripsi:
          'Pengusulan rekomendasi studi dan izin resmi melanjutkan pendidikan formal bagi pegawai kantor dan guru madrasah di lingkungan Kemenag Parepare.',
        labelPanduan: 'Regulasi & Format Izin (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1uzJewOqNX7uU5brD_DlVVgZOzfAAgx6q/view?usp=sharing',
        labelFormulir: 'Formulir Izin Belajar',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSfRegdEjQddNKQQker3t5dIcaQfsEMOCTHCFEtQaTJ68KeiIA/viewform?usp=sf_link',
      },
      {
        kodeLayanan: 'A.8',
        nama: 'Peninjauan Masa Kerja (PMK)',
        sasaran: 'PNS',
        deskripsi:
          'Pengajuan perhitungan kembali masa kerja yang relevan (sebelum diangkat menjadi CPNS) untuk disesuaikan dengan pangkat dan gaji pokok ASN.',
        labelPanduan: 'Format Berkas & Syarat (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/14kooPMRQP8esu3L65CU7QdZmKd7PZzfm/view?usp=sharing',
        labelFormulir: 'Formulir Usul PMK',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSfgwkShYttjo-VQjVL0L2tqAtIe5iAO9IHTrN7tA_oKaJnJTA/viewform',
      },
      {
        kodeLayanan: 'A.9',
        nama: 'Usul Mutasi Internal',
        sasaran: 'PNS',
        deskripsi:
          'Pengajuan perpindahan tugas atau penempatan kerja pegawai antarunit/satuan kerja di lingkungan internal Kantor Kementerian Agama Kota Parepare.',
        labelPanduan: 'SOP & Syarat Mutasi Internal (PDF)',
        urlPanduan: '',
        labelFormulir: 'Formulir Mutasi Internal',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLScvGfI8iXruXIZAwv1MQL-QTls2BIY-aMa7ubK06OfBj5n4bQ/viewform',
      },
      {
        kodeLayanan: 'A.10',
        nama: 'Usul Pemberhentian PPPK',
        sasaran: 'PPPK',
        deskripsi:
          'Pengajuan pemberhentian Pegawai Pemerintah dengan Perjanjian Kerja (PPPK), antara lain karena berakhirnya perjanjian kerja, permohonan sendiri, atau sebab lain sesuai ketentuan peraturan perundang-undangan.',
        labelPanduan: 'Syarat & Format Berkas (PDF)',
        urlPanduan: '',
        labelFormulir: 'Formulir Usul Pemberhentian',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSf3udMK4BwTpozOdsvAJ3NqEPhoH2fDhQndcyN3n8orq_P3pQ/viewform',
      },
    ],
  },
  {
    huruf: 'B',
    judul: 'Layanan Kesejahteraan dan Penghargaan',
    subjudul:
      'Pemberian tanda kehormatan dan pengakuan atas dedikasi pengabdian ASN.',
    layanan: [
      {
        kodeLayanan: 'B.1',
        nama: 'Usul Satyalancana Karya Satya (SLKS)',
        sasaran: 'PNS',
        deskripsi:
          'Pengusulan penganugerahan tanda kehormatan Presiden RI atas kesetiaan dan pengabdian ASN secara terus-menerus selama 10, 20, atau 30 tahun.',
        labelPanduan: 'Pedoman Berkas Usulan (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1O8upER9aHNhd8zPorE8skVwLrQKUBsRG/view?usp=sharing',
        labelFormulir: 'Formulir Pendaftaran SLKS',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLScqLgMjEn2i-ngU20YDlHUXNP9DPh1CdTFa-mK8YWYHb1AkQw/viewform?usp=dialog',
      },
      {
        kodeLayanan: 'B.2',
        nama: 'Format Permohonan Surat Cuti (PPPK & PNS)',
        sasaran: 'PNS & PPPK',
        deskripsi:
          'Formulir resmi permohonan izin cuti (Tahunan, Sakit, Alasan Penting, Melahirkan, dan Besar) sesuai Peraturan BKN No. 24/2017 & No. 7/2021.',
        labelPanduan: 'Unduh Format Blanko Cuti (Google Drive)',
        urlPanduan:
          'https://drive.google.com/drive/folders/1UAdx1xtEzcZTqmQjGynzlVS9VwOmM6If',
        labelFormulir: 'Formulir Pengajuan Cuti',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSd2VfNcgMkF8GlmewTPqf6qNZBmqgFTZv0XvJnQyH0hYbz8nA/viewform',
      },
    ],
  },
  {
    huruf: 'C',
    judul: 'Layanan Administrasi Rutin dan Pendukung',
    subjudul:
      'Pemenuhan kewajiban pelaporan kinerja, perizinan cuti kerja, konsultasi teknis, dan survei mutu.',
    layanan: [
      {
        kodeLayanan: 'C.1',
        nama: 'Konsultasi & Pendampingan Teknis Kepegawaian',
        sasaran: 'Seluruh ASN',
        deskripsi:
          'Fasilitas konsultasi tatap muka atau daring terkait penanganan hambatan berkas kepegawaian, verifikasi data, dan regulasi ASN bersama tim Subbag TU.',
        labelPanduan: 'SOP Konsultasi Teknis',
        urlPanduan:
          'https://drive.google.com/file/d/13Lnh4yRnBaGkVLjAHl5FQozGPG2faqJi/view?usp=sharing',
        labelFormulir: 'Registrasi Jadwal Konsultasi',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSdFmsHeoGKeBsR4XtHsB5WdJUhh42HPi8yTb5xfiuq8BiSWPw/viewform?usp=dialog',
      },
      {
        kodeLayanan: 'C.2',
        nama: 'Unggah Laporan Capaian Kinerja Bulanan (LCKB)',
        sasaran: 'PNS & PPPK',
        deskripsi:
          'Pintu pengunggahan digital berkas laporan realisasi kinerja bulanan bagi seluruh pejabat fungsional, guru madrasah, dan pelaksana teknis.',
        labelPanduan: 'Format Baku LCKB (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1RqGRj-NwnM3CuThOzx1M0HSM6MdZLxv2/view?usp=sharing',
        labelFormulir: 'Portal Unggah LCKB',
        urlFormulir:
          'https://docs.google.com/forms/d/1g43y26ZJqC3Jt33K8xSgpcXHkm4cllFB23ccS3R6JAI/edit',
      },
      {
        kodeLayanan: 'C.3',
        nama: 'Survei Kepuasan Layanan Masyarakat',
        sasaran: 'Seluruh Masyarakat',
        deskripsi:
          'Instrumen survei kepuasan masyarakat untuk mengukur mutu, kecepatan, dan transparansi pelayanan kepegawaian Kantor Kemenag Kota Parepare.',
        labelPanduan: 'Informasi Penilaian SKM',
        urlPanduan:
          'https://drive.google.com/file/d/1vfRFnVWrHRL4Uq13FqG-evYlggLorzJe/view?usp=sharing',
        labelFormulir: 'Kuesioner Survei SKM',
        urlFormulir:
          'https://skm.go.id/share/instansi/0dc5ab4e-d242-49b3-9755-20739a7f7856/2',
      },
      {
        kodeLayanan: 'C.4',
        nama: 'Upload Suket/Pemberitahuan/Izin ketidakhadiran Bulan Jan-Desember 2026',
        sasaran: 'PNS & PPPK',
        deskripsi:
          'Fasilitas pengunggahan Surat Keterangan, Pemberitahuan, atau Izin ketidakhadiran (lupa absen, TL/PSW, dan izin) berdasarkan rekap aplikasi PUSAKA periode Januari–Desember 2026 sesuai Lampiran II Keputusan Sekjen Kemenag No. 83 Tahun 2019. Berkas fisik beserta printout absensi PUSAKA wajib diserahkan ke Urusan Kepegawaian paling lambat tanggal 5 bulan berikutnya.',
        labelPanduan: 'Unduh Format Surat Lupa Absen (Google Drive)',
        urlPanduan:
          'https://docs.google.com/document/d/1DEoWj5mDrTXZhgjAkwdPH5Tg03TyLhij/edit?usp=sharing&ouid=112206925890698995511&rtpof=true&sd=true',
        labelFormulir: 'Formulir Upload Ketidakhadiran',
        urlFormulir: 'https://forms.gle/7pctp7yoxTeCKo5F6',
      },
      {
        kodeLayanan: 'C.5',
        nama: 'Perbaikan Data ASN',
        sasaran: 'Seluruh ASN',
        deskripsi:
          'Layanan pemutakhiran, sinkronisasi, dan perbaikan anomali data profil kepegawaian untuk diintegrasikan pada aplikasi kepegawaian nasional.',
        labelPanduan: 'Daftar Bukti Dukung (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1uFUalk2-oBcyPpik7Ox1MVCdi-YXfZ1R/view?usp=sharing',
        labelFormulir: 'Formulir Perbaikan Data',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSfBggTnpzWIrLSYqiVhRQPOlvp43D2dhXahb0uVBvuJDdjCZw/viewform',
      },
      {
        kodeLayanan: 'C.6',
        nama: 'Penyesuaian Simpeg5',
        sasaran: 'Seluruh ASN',
        deskripsi:
          'Permohonan penyelesaian kendala teknis atau penyesuaian pembaruan data spesifik yang belum tersinkronisasi pada platform Simpeg5 Kementerian Agama.',
        labelPanduan: 'Panduan Kendala Simpeg5 (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1bNxNXymIdRnOwVmUlsw6q0L6kpWoK08G/view?usp=sharing',
        labelFormulir: 'Formulir Penyesuaian Simpeg5',
        urlFormulir: 'https://forms.gle/7pctp7yoxTeCKo5F6/closedform',
      },
      {
        kodeLayanan: 'C.7',
        nama: 'Layanan Kepegawaian Lainnya',
        sasaran: 'Seluruh ASN',
        deskripsi:
          'Fasilitas bantuan untuk pengajuan administrasi atau urusan kepegawaian yang tidak tercantum secara spesifik pada katalog layanan di atas.',
        labelPanduan: 'Ketentuan Layanan Umum (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1m-KuDE1Df8Eq-SGkPamt4aDPO6brFy-K/view?usp=sharing',
        labelFormulir: 'Formulir Bantuan Lainnya',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLScWhl2aG5jxxK4NhmZBqcy9diVyr21GvSFax4zfeT4fXLqouA/viewform',
      },
      {
        kodeLayanan: 'C.8',
        nama: 'Laporan Penilaian Kinerja Periodik/Triwulan dan Tahunan 2026',
        sasaran: 'Seluruh ASN',
        deskripsi:
          'Pelaporan Penilaian Kinerja Periodik/Triwulan dan Tahunan Tahun 2026 sebagai bagian dari monitoring dan evaluasi penyelesaian penilaian kinerja serta pengarsipan. Dilaporkan paling lambat 1 bulan setelah masa penilaian berakhir.',
        labelPanduan: 'Ketentuan SKP (PDF)',
        urlPanduan:
          'https://drive.google.com/file/d/1m-KuDE1Df8Eq-SGkPamt4aDPO6brFy-K/view?usp=sharing',
        labelFormulir: 'Unggah Dokumen Penilaian Kinerja',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSc2unuG3GaGFjbJ4q1jtu1cWgrFYFkVQxiaANfYdoiqlWbKiw/viewform',
      },
    ],
  },
];

export function cloneDefaultSimpelSdmLayanan(): KelompokLayananSimpelSdm[] {
  return DEFAULT_SIMPEL_SDM_LAYANAN.map((group) => ({
    ...group,
    layanan: group.layanan.map((item) => ({ ...item })),
  }));
}

export function normalizeSimpelSdmCatalog(
  raw: unknown
): KelompokLayananSimpelSdm[] {
  const result = validateSimpelSdmCatalog(raw);
  if (result.ok) {
    return result.data;
  }
  return cloneDefaultSimpelSdmLayanan();
}
