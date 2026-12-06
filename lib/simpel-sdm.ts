import { z } from 'zod';

export type SasaranLayanan =
  | 'PNS'
  | 'PNS & PPPK'
  | 'Seluruh ASN'
  | 'Seluruh Masyarakat';

export const SASARAN_LAYANAN_OPTIONS: SasaranLayanan[] = [
  'PNS',
  'PNS & PPPK',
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

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const layananSimpelSdmSchema = z
  .object({
    kodeLayanan: z
      .string()
      .trim()
      .min(1, 'Kode layanan wajib diisi.')
      .max(20, 'Kode layanan maksimal 20 karakter.'),
    nama: z
      .string()
      .trim()
      .min(2, 'Nama layanan wajib diisi minimal 2 karakter.')
      .max(200, 'Nama layanan maksimal 200 karakter.'),
    sasaran: z.enum(['PNS', 'PNS & PPPK', 'Seluruh ASN', 'Seluruh Masyarakat']),
    deskripsi: z
      .string()
      .trim()
      .min(5, 'Deskripsi layanan wajib diisi minimal 5 karakter.')
      .max(1000, 'Deskripsi layanan maksimal 1000 karakter.'),
    labelPanduan: z
      .string()
      .trim()
      .min(2, 'Label tombol panduan wajib diisi.')
      .max(120, 'Label tombol panduan maksimal 120 karakter.'),
    urlPanduan: z
      .string()
      .trim()
      .refine(isValidHttpUrl, {
        message: 'URL panduan harus diawali dengan http:// atau https:// yang valid.',
      }),
    labelFormulir: z
      .string()
      .trim()
      .max(120, 'Label tombol pengajuan maksimal 120 karakter.')
      .optional(),
    urlFormulir: z
      .string()
      .trim()
      .optional()
      .refine((val) => !val || isValidHttpUrl(val), {
        message: 'URL pengajuan harus diawali dengan http:// atau https:// yang valid.',
      }),
  })
  .transform((item) => {
    const cleanUrlFormulir = item.urlFormulir?.trim() || undefined;
    const cleanLabelFormulir = cleanUrlFormulir
      ? item.labelFormulir?.trim() || 'Formulir Pengajuan'
      : undefined;

    return {
      kodeLayanan: item.kodeLayanan,
      nama: item.nama,
      sasaran: item.sasaran,
      deskripsi: item.deskripsi,
      labelPanduan: item.labelPanduan,
      urlPanduan: item.urlPanduan,
      ...(cleanUrlFormulir
        ? {
            labelFormulir: cleanLabelFormulir,
            urlFormulir: cleanUrlFormulir,
          }
        : {}),
    };
  });

export const kelompokLayananSimpelSdmSchema = z.object({
  huruf: z
    .string()
    .trim()
    .min(1, 'Kode kelompok wajib diisi.')
    .max(5, 'Kode kelompok maksimal 5 karakter.'),
  judul: z
    .string()
    .trim()
    .min(2, 'Judul kelompok wajib diisi.')
    .max(200, 'Judul kelompok maksimal 200 karakter.'),
  subjudul: z
    .string()
    .trim()
    .max(500, 'Subjudul kelompok maksimal 500 karakter.'),
  layanan: z.array(layananSimpelSdmSchema),
});

export const simpelSdmCatalogSchema = z
  .array(kelompokLayananSimpelSdmSchema)
  .min(1, 'Minimal harus terdapat satu kelompok layanan.')
  .superRefine((groups, ctx) => {
    const seenCodes = new Set<string>();
    groups.forEach((group, gIdx) => {
      group.layanan.forEach((item, lIdx) => {
        const key = item.kodeLayanan.toUpperCase();
        if (seenCodes.has(key)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Kode layanan "${item.kodeLayanan}" duplikat. Setiap layanan harus memiliki kode unik.`,
            path: [gIdx, 'layanan', lIdx, 'kodeLayanan'],
          });
        } else {
          seenCodes.add(key);
        }
      });
    });
  });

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
        labelFormulir: 'Formulir Usul Gelar',
        urlFormulir:
          'https://docs.google.com/forms/d/e/1FAIpQLSf3Kg0Y2GBxevEagh8YMsYzqam1G1bjAy1uTLWWPV4X1G_IlA/closedform',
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
        nama: 'Format Permohonan Surat Cuti (PPPK & PNS)',
        sasaran: 'PNS & PPPK',
        deskripsi:
          'Formulir resmi permohonan izin cuti (Tahunan, Sakit, Alasan Penting, Melahirkan, dan Besar) sesuai Peraturan BKN No. 24/2017 & No. 7/2021.',
        labelPanduan: 'Unduh Format Blanko Cuti (Google Drive)',
        urlPanduan:
          'https://drive.google.com/drive/folders/1UAdx1xtEzcZTqmQjGynzlVS9VwOmM6If',
      },
      {
        kodeLayanan: 'C.5',
        nama: 'Format Surat Keterangan Lupa Absen (PNS & PPPK)',
        sasaran: 'PNS & PPPK',
        deskripsi:
          'Template resmi surat pertanggungjawaban bukti kehadiran bagi pegawai atau guru madrasah yang mengalami lupa absen atau kendala teknis pada aplikasi presensi elektronik (Pusaka/Presensi Online) untuk disahkan atasan langsung.',
        labelPanduan: 'Unduh Format Surat Lupa Absen (Google Drive)',
        urlPanduan:
          'https://docs.google.com/document/d/1DEoWj5mDrTXZhgjAkwdPH5Tg03TyLhij/edit?usp=sharing&ouid=112206925890698995511&rtpof=true&sd=true',
        labelFormulir: 'Registrasi Jadwal Konsultasi',
        urlFormulir: 'https://forms.gle/7pctp7yoxTeCKo5F6',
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
  const parsed = simpelSdmCatalogSchema.safeParse(raw);
  if (parsed.success) {
    return parsed.data;
  }
  return cloneDefaultSimpelSdmLayanan();
}
