-- db/chatbot.sql
-- Jalankan di Supabase Dashboard > SQL Editor SETELAH project Supabase yang benar tersedia.
-- Aman dijalankan ulang: struktur tabel & kebijakan idempoten, dan isi chatbot_kb disinkronkan
-- ulang dengan 32 topik terverifikasi tanpa menghapus riwayat chatbot_interaksi / chatbot_umpan_balik.

-- 1) Basis pengetahuan chatbot (terpisah dari tabel "faqs" agar halaman /faq di website tidak ikut berubah)
create table if not exists public.chatbot_kb (
  id bigint generated always as identity primary key,
  kategori text not null default 'Umum',
  pertanyaan_variasi text[] not null,
  jawaban_variasi text[] not null,
  aktif boolean not null default true,
  dibuat_pada timestamptz not null default now()
);

-- 2) Catatan SEMUA interaksi (bahan evaluasi: proporsi terjawab otomatis, waktu proses, topik terbanyak)
--    status: sapaan | teridentifikasi | saran | fallback
create table if not exists public.chatbot_interaksi (
  id uuid primary key,
  pesan text not null check (char_length(pesan) between 1 and 300),
  status text not null check (status in ('sapaan', 'teridentifikasi', 'saran', 'fallback')),
  kategori text check (kategori is null or char_length(kategori) <= 100),
  skor numeric check (skor is null or (skor >= 0 and skor <= 1)),
  durasi_ms integer check (durasi_ms is null or (durasi_ms >= 0 and durasi_ms <= 60000)),
  dibuat_pada timestamptz not null default now()
);
create index if not exists chatbot_interaksi_dibuat_idx on public.chatbot_interaksi (dibuat_pada desc);
create index if not exists chatbot_interaksi_status_idx on public.chatbot_interaksi (status);

-- 3) Umpan balik 👍 (1) / 👎 (-1) per jawaban; satu suara per interaksi
create table if not exists public.chatbot_umpan_balik (
  id bigint generated always as identity primary key,
  interaksi_id uuid not null unique references public.chatbot_interaksi(id) on delete cascade,
  nilai smallint not null check (nilai in (1, -1)),
  dibuat_pada timestamptz not null default now()
);

-- 4) Keamanan (RLS & Hak Akses)
alter table public.chatbot_kb enable row level security;
alter table public.chatbot_interaksi enable row level security;
alter table public.chatbot_umpan_balik enable row level security;

grant select on public.chatbot_kb to anon, authenticated;
grant insert on public.chatbot_interaksi to anon, authenticated;
grant insert on public.chatbot_umpan_balik to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

drop policy if exists "chatbot_kb dapat dibaca publik" on public.chatbot_kb;
create policy "chatbot_kb dapat dibaca publik" on public.chatbot_kb
  for select using (aktif = true);

drop policy if exists "chatbot_interaksi boleh ditambah" on public.chatbot_interaksi;
create policy "chatbot_interaksi boleh ditambah" on public.chatbot_interaksi
  for insert with check (
    char_length(pesan) between 1 and 300
    and status in ('sapaan', 'teridentifikasi', 'saran', 'fallback')
    and (kategori is null or char_length(kategori) <= 100)
    and (skor is null or (skor >= 0 and skor <= 1))
  );

drop policy if exists "chatbot_umpan_balik boleh ditambah" on public.chatbot_umpan_balik;
create policy "chatbot_umpan_balik boleh ditambah" on public.chatbot_umpan_balik
  for insert with check (nilai in (1, -1));

-- Sengaja TIDAK ada policy select/update/delete untuk chatbot_interaksi dan chatbot_umpan_balik:
-- isinya hanya bisa dibaca dari Dashboard Supabase atau lewat kunci service_role di server.
-- Jangan membuat VIEW di schema public tanpa "security_invoker = true", karena view dapat membuka data ini.

-- 5) Sinkronisasi 32 topik FAQ terverifikasi dari data/chatbot-faq.json
begin;
truncate table public.chatbot_kb restart identity;
insert into public.chatbot_kb (kategori, pertanyaan_variasi, jawaban_variasi) values
  ('Prosedur PPID',
    ARRAY[
      'apa syarat permohonan informasi publik',
      'bagaimana syarat minta data di ppid kemenag',
      'dokumen apa yang dibutuhkan untuk ajukan informasi publik',
      'persyaratan permohonan informasi',
      'bagaimana cara meminta data informasi di kemenag parepare',
      'syarat minta data dokumen ppid',
      'berkas apa saja yang harus disiapkan untuk meminta informasi publik',
      'bagaimana prosedur permohonan informasi publik',
      'bagaimana cara mengajukan permohonan informasi publik',
      'alur permintaan informasi publik di ppid',
      'apakah bisa ajukan permohonan informasi secara online',
      'bagaimana cara minta informasi lewat email ppid'
    ],
    ARRAY[
      'Persyaratan dan cara pengajuan permohonan informasi publik di PPID Kemenag Kota Parepare (berdasarkan SOP Nomor B-1826/Kk.21.16/1/OT.01.3/11/2026):
• Menyiapkan Surat Permohonan informasi.
• Melampirkan identitas diri yang berlaku (KTP, SIM, Paspor, atau tanda pengenal lainnya yang berlaku).
• Wajib membawa surat kuasa apabila permohonan diwakilkan.
• Mencantumkan Legal Standing Operasional Lembaga Pemohon apabila pemohon merupakan lembaga.
• Pengajuan disampaikan ke PPID Unit melalui Petugas Layanan Informasi dan Data dengan cara datang langsung, melalui email, atau mengisi permohonan secara online.',
      'Dokumen syarat dan cara mengajukan permohonan informasi publik di PPID Kemenag Kota Parepare (SOP Nomor B-1826/Kk.21.16/1/OT.01.3/11/2026):
1. Surat Permohonan informasi.
2. Identitas diri yang berlaku (KTP/SIM/Paspor/tanda pengenal lainnya yang berlaku).
3. Surat kuasa jika permohonan diwakilkan.
4. Legal Standing Operasional Lembaga Pemohon jika pemohon merupakan lembaga.

Permohonan disampaikan ke PPID Unit melalui Petugas Layanan Informasi dan Data dengan datang langsung, lewat email, atau secara online. Jika berkas belum memenuhi syarat, petugas akan mengembalikannya disertai catatan bagian yang harus dilengkapi atau diperbaiki.'
    ]),
  ('Waktu & Biaya PPID',
    ARRAY[
      'berapa lama jangka waktu permohonan informasi diproses',
      'kapan permohonan informasi saya dijawab',
      'waktu pelayanan informasi ppid',
      'berapa hari ppid memproses data pemohon',
      'permohonan saya dibalas dalam berapa hari',
      'berapa lama permintaan data diproses ppid',
      'jangka waktu tanggapan informasi',
      'apakah waktu proses permohonan informasi bisa diperpanjang',
      'berapa lama maksimal perpanjangan layanan informasi ppid',
      'berapa lama proses pelayanan informasi publik',
      'waktu penyelesaian permohonan informasi publik',
      'durasi proses layanan informasi publik kemenag'
    ],
    ARRAY[
      'Standar waktu pelayanan permohonan informasi publik di PPID Kemenag Kota Parepare (berdasarkan UU Nomor 14 Tahun 2008 dan SOP Nomor B-1826/Kk.21.16/1/OT.01.3/11/2026):
1. PPID Unit memiliki waktu paling lambat 10 (sepuluh) hari kerja untuk memenuhi jawaban permohonan informasi yang telah memenuhi syarat.
2. Waktu pemenuhan permohonan informasi dapat diperpanjang paling lama 7 (tujuh) hari kerja oleh PPID Unit dengan membuat surat pemberitahuan berikut alasannya.',
      'Ketentuan jangka waktu proses permohonan informasi publik di PPID Kemenag Kota Parepare (SOP Nomor B-1826/Kk.21.16/1/OT.01.3/11/2026):
• Waktu pemenuhan jawaban awal: maksimal 10 hari kerja.
• Perpanjangan waktu: maksimal 7 hari kerja, disertai surat pemberitahuan berikut alasannya dari PPID Unit.'
    ]),
  ('Waktu & Biaya PPID',
    ARRAY[
      'berapa biaya layanan permohonan informasi',
      'apakah minta data ppid berbayar',
      'tarif layanan informasi publik kemenag',
      'berapa biaya fotokopi berkas informasi',
      'ongkos pengurusan data ppid',
      'minta informasi di ppid bayar atau gratis',
      'apakah layanan ppid gratis',
      'berapa biaya memperoleh informasi publik',
      'berapa biaya mengajukan permohonan informasi publik',
      'apakah pengajuan permohonan informasi dikenakan biaya'
    ],
    ARRAY[
      'Ketentuan biaya pelayanan PPID Kementerian Agama:
• Pelayanan dan permohonan informasi publik adalah Rp0 (Gratis).
• Pengiriman dokumen dalam format digital/softcopy via email tidak dipungut biaya apa pun.
• Biaya penggandaan berkas fisik (fotokopi) atau penyediaan flashdisk ditanggung sendiri oleh pemohon.',
      'Layanan informasi di PPID Kemenag Parepare bebas biaya (gratis). Pemohon hanya bertanggung jawab mandiri atas biaya penggandaan fisik jika membutuhkan salinan berkas cetak.'
    ]),
  ('Keberatan & Sengketa PPID',
    ARRAY[
      'bagaimana cara mengajukan keberatan informasi',
      'prosedur pengajuan keberatan ppid',
      'saya tidak puas dengan jawaban ppid kemenag',
      'alur sengketa informasi publik di kemenag',
      'cara sengketa informasi ke komisi informasi',
      'permohonan informasi saya ditolak apa yang bisa dilakukan',
      'cara keberatan kepada atasan ppid',
      'syarat pengajuan keberatan informasi ppid',
      'berapa lama jawaban keberatan dari atasan ppid',
      'kalau permohonan informasi atau data saya ditolak bagaimana'
    ],
    ARRAY[
      'Tahapan pengajuan keberatan dan sengketa informasi publik di PPID Kemenag Kota Parepare (berdasarkan SOP Nomor B-1827/Kk.21.16/1/OT.01.3/11/2026 dan Nomor B-1828/Kk.21.16/1/OT.01.3/11/2026):
1. Apabila permohonan informasi ditolak atau tidak terlayani sebagian maupun seluruhnya oleh PPID Unit, pemohon berhak mengajukan keberatan kepada Kepala Kantor Kementerian Agama Kota Parepare selaku Atasan PPID Unit.
2. Pemohon mengisi Formulir Pengajuan Keberatan dan melampirkan fotokopi identitas diri yang berlaku (KTP/SIM/Paspor/tanda pengenal lainnya). Apabila diwakilkan, wajib membawa Surat Kuasa.
3. Atasan PPID Unit memberikan jawaban atau keputusan atas pengajuan keberatan paling lama 30 (tiga puluh) hari kerja.
4. Petugas Pelayanan Informasi menyampaikan jawaban atau surat penolakan permohonan kepada pemohon melalui WhatsApp atau email, disertai tanda bukti penerimaan.
5. Jika pemohon tidak puas atau menolak jawaban Atasan PPID Unit, pemohon dapat membawa keberatan tersebut menjadi sengketa informasi ke Komisi Informasi (melalui tahap pemeriksaan awal dan mediasi; apabila salah satu pihak tidak setuju dengan keputusan Komisi Informasi, dapat berlanjut ke tahap ajudikasi).'
    ]),
  ('Klasifikasi Informasi',
    ARRAY[
      'apa saja informasi yang dikecualikan di kemenag',
      'informasi apa yang tidak boleh diminta di ppid',
      'apakah semua data kementerian agama boleh diminta masyarakat',
      'data rahasia kemenag',
      'daftar informasi yang dikecualikan ppid',
      'contoh informasi tertutup di kemenag',
      'data apa saja yang tidak bisa diakses publik'
    ],
    ARRAY[
      'Klasifikasi Informasi yang Dikecualikan (tidak dapat diakses publik):
• Berkas yang berkaitan langsung dengan proses penegakan hukum yang sedang berjalan
• Data pribadi/privasi pegawai (seperti rekam medis, nomor rekening pribadi, dokumen keluarga)
• Rahasia jabatan dan rahasia negara sesuai undang-undang
• Dokumen yang masih berupa draf kerja atau belum diputuskan secara final'
    ]),
  ('Layanan KUA & Pernikahan',
    ARRAY[
      'bagaimana persyaratan menikah',
      'apa saja syarat nikah di kua',
      'dokumen apa yang harus disiapkan untuk daftar nikah',
      'cara pendaftaran nikah di kemenag parepare',
      'syarat berkas kawin',
      'berkas daftar nikah',
      'daftar nikah online lewat simkah kemenag',
      'syarat menikah usia di bawah 19 atau 21 tahun dispensasi kawin'
    ],
    ARRAY[
      'Persyaratan pendaftaran kehendak nikah di Kantor Urusan Agama (KUA) berdasarkan PMA Nomor 30 Tahun 2024 tentang Pencatatan Pernikahan (pendaftaran dilakukan di KUA kecamatan tempat akad nikah atau secara daring melalui SIMKAH di simkah4.kemenag.go.id):
1. Surat pengantar nikah dari desa/kelurahan tempat tinggal calon pengantin (Formulir N1).
2. Fotokopi Akta Kelahiran, fotokopi KTP, dan fotokopi Kartu Keluarga (KK) calon pengantin.
3. Surat rekomendasi nikah dari KUA kecamatan asal apabila akad nikah dilaksanakan di luar kecamatan domisili.
4. Surat keterangan sehat dari fasilitas kesehatan.
5. Surat persetujuan kedua calon pengantin (Formulir N4).
6. Izin tertulis orang tua/wali (Formulir N5) bagi calon pengantin berusia di bawah 21 tahun, atau dispensasi kawin dari Pengadilan Agama bagi yang berusia di bawah 19 tahun.
7. Dokumen pendukung sesuai status: surat izin atasan/kesatuan (bagi anggota TNI/Polri), akta cerai (bagi duda/janda cerai), akta/surat keterangan kematian (bagi duda/janda ditinggal mati), atau penetapan izin poligami dari Pengadilan Agama jika relevan.
8. Pas foto berlatar biru ukuran 2x3 (4 lembar) dan 4x6 (2 lembar).

Catatan: Berkas pendaftaran diserahkan paling lambat 10 hari kerja sebelum jadwal akad nikah. Apabila kurang dari 10 hari kerja, pemohon wajib melampirkan surat dispensasi dari Camat setempat.',
      'Pendaftaran nikah di KUA (PMA No. 30/2024) dilakukan langsung di KUA tempat akad atau via SIMKAH (simkah4.kemenag.go.id) minimal 10 hari kerja sebelum akad (jika kurang, wajib melampirkan dispensasi Camat). Syarat utamanya meliputi surat pengantar nikah dari kelurahan (N1), fotokopi KTP, KK, dan Akta Kelahiran, surat keterangan sehat, persetujuan calon pengantin (N4), rekomendasi KUA asal (jika di luar kecamatan domisili), izin orang tua bagi usia di bawah 21 tahun, serta pas foto latar biru 2x3 (4 lembar) dan 4x6 (2 lembar).'
    ]),
  ('Layanan KUA & Pernikahan',
    ARRAY[
      'berapa biaya nikah di kua',
      'apakah menikah di kua bayar',
      'tarif nikah di luar kantor kua',
      'biaya nikah resmi kemenag',
      'ongkos penghulu nikah',
      'budget nikah',
      'nikah di rumah atau gedung bayar berapa',
      'biaya panggil penghulu akad nikah di rumah'
    ],
    ARRAY[
      'Ketentuan tarif resmi pencatatan nikah di Kementerian Agama berdasarkan PP Nomor 59 Tahun 2018 tentang Jenis dan Tarif atas Jenis PNBP yang Berlaku pada Kementerian Agama dan PMA Nomor 30 Tahun 2024:
• Akad nikah dilaksanakan di Kantor KUA pada hari dan jam kerja: Rp0 (Gratis).
• Akad nikah dilaksanakan di luar Kantor KUA atau di luar hari/jam kerja: Rp600.000.
• Pembayaran biaya nikah di luar kantor/jam kerja disetor langsung ke kas negara melalui bank persepsi/sistem billing resmi (tidak dibayarkan tunai kepada penghulu atau petugas KUA).
• Bagi warga tidak mampu secara ekonomi atau korban bencana yang memenuhi ketentuan dan melampirkan surat keterangan dari kelurahan/desa, dapat dikenakan tarif Rp0 (Gratis).',
      'Sesuai PP Nomor 59 Tahun 2018, akad nikah di Kantor KUA pada hari dan jam kerja adalah Rp0 (Gratis), sedangkan di luar Kantor KUA atau di luar jam kerja dikenakan tarif Rp600.000 yang disetor langsung ke kas negara melalui bank persepsi (bukan tunai ke petugas).'
    ]),
  ('Layanan KUA & Pernikahan',
    ARRAY[
      'bagaimana syarat numpang nikah',
      'surat rekomendasi nikah luar daerah',
      'cara minta surat rekomendasi nikah di kua',
      'syarat numpang nikah di kota parepare'
    ],
    ARRAY[
      'Persyaratan pengurusan Surat Rekomendasi Nikah (numpang nikah) bagi calon pengantin yang akan melangsungkan akad nikah di luar kecamatan tempat tinggalnya (berdasarkan PMA Nomor 30 Tahun 2024 tentang Pencatatan Pernikahan):
1. Surat pengantar nikah dari desa/kelurahan domisili asal (Formulir N1).
2. Fotokopi KTP, Kartu Keluarga (KK), dan Akta Kelahiran pemohon.
3. Fotokopi KTP calon pasangan serta informasi KUA kecamatan tujuan pelaksanaan akad nikah.
4. Dokumen status tambahan apabila relevan (akta cerai bagi duda/janda cerai atau surat keterangan/akta kematian bagi duda/janda ditinggal mati).

Catatan: Surat rekomendasi diterbitkan oleh KUA kecamatan domisili asal untuk diserahkan ke KUA kecamatan tujuan tempat akad nikah, dan layanan ini tidak dipungut biaya (Rp0 / Gratis).',
      'Untuk numpang nikah di luar kecamatan domisili (PMA No. 30/2024), pemohon mengurus Surat Rekomendasi Nikah di KUA kecamatan asal dengan membawa surat pengantar kelurahan (N1), fotokopi KTP, KK, dan Akta Kelahiran pemohon, fotokopi KTP calon pasangan, serta dokumen status tambahan jika relevan. Layanan penerbitan rekomendasi nikah di KUA adalah gratis (Rp0).'
    ]),
  ('Layanan KUA & Pernikahan',
    ARRAY[
      'bagaimana cara mengurus buku nikah yang hilang atau rusak',
      'syarat duplikat buku nikah',
      'buku nikah hilang',
      'ganti buku nikah rusak',
      'buku nikah robek rusak atau kena banjir bagaimana cara ganti baru'
    ],
    ARRAY[
      'Persyaratan penerbitan Duplikat Buku Nikah di Kantor Urusan Agama (KUA) tempat pernikahan dicatat berdasarkan PMA Nomor 30 Tahun 2024 tentang Pencatatan Pernikahan:
• Buku Nikah Hilang: Surat Keterangan Kehilangan dari Kepolisian, fotokopi KTP, fotokopi Kartu Keluarga (KK), dan pas foto berlatar biru ukuran 2x3.
• Buku Nikah Rusak: Membawa fisik Buku Nikah yang rusak, fotokopi KTP, fotokopi Kartu Keluarga (KK), dan pas foto berlatar biru ukuran 2x3.

Catatan: Penerbitan duplikat buku nikah di KUA tidak dipungut biaya (Rp0 / Gratis).',
      'Pengurusan Duplikat Buku Nikah (PMA No. 30/2024) dilakukan di KUA tempat menikah dengan membawa fotokopi KTP, KK, dan pas foto latar biru 2x3, ditambah Surat Keterangan Kehilangan dari Kepolisian (jika hilang) atau fisik Buku Nikah yang rusak (jika rusak). Layanan ini gratis (Rp0).'
    ]),
  ('Bimas Islam — Arah Kiblat',
    ARRAY[
      'bagaimana cara mengajukan pengukuran arah kiblat',
      'syarat kalibrasi arah kiblat masjid',
      'cara minta ukur arah kiblat mushalla di parepare',
      'pengukuran arah kiblat kemenag',
      'alur permohonan pengukuran arah kiblat masjid dan mushollah di kemenag parepare',
      'berapa lama proses pengukuran arah kiblat oleh seksi bimas islam',
      'bagaimana cara mendapatkan berita acara hasil pengukuran arah kiblat',
      'siapa yang melakukan pengukuran arah kiblat masjid di kota parepare',
      'alat apa yang digunakan kemenag untuk mengukur arah kiblat',
      'prosedur surat permohonan ukur arah kiblat mushollah ke kemenag parepare',
      'siapa yang menandatangani berita acara pengukuran arah kiblat masjid',
      'di mana mengajukan pengukuran arah kiblat rumah ibadah di parepare'
    ],
    ARRAY[
      'Layanan Pengukuran Arah Kiblat pada Masjid/Mushollah pada Seksi Bimbingan Masyarakat (Bimas) Islam Kantor Kemenag Kota Parepare (SOP Nomor B-48/Kk.21.16/1/OT.01.3/10/2024) meliputi tahapan berikut:

• Kelengkapan Utama: Surat Permohonan dan Kelengkapan Dokumen (rincian dokumen lampiran yang dibutuhkan dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare).
• Alur & Mutu Waktu Layanan:
  1. Penerimaan & Verifikasi Berkas (15 menit): Staf menerima Surat Permohonan dan memeriksa kelengkapan berkas (5 menit), Penyusun memverifikasi berkas (5 menit), dan Kepala Seksi Bimas Islam memeriksa serta memberi paraf persetujuan berkas (5 menit).
  2. Penerbitan Surat Tugas (20 menit): Penyusun membuat konsep Surat Tugas pengukuran arah kiblat (10 menit), diparaf Kepala Seksi Bimas Islam (5 menit), lalu ditandatangani oleh Kepala Kantor Kemenag Kota Parepare (5 menit).
  3. Pengukuran di Lokasi (1 hari): Petugas turun ke lokasi sesuai Surat Tugas untuk melakukan pengukuran arah kiblat menggunakan alat ukur Qiblat Tracker dan GPS Lokasi.
  4. Penerbitan Berita Acara (30 menit): Petugas menyusun konsep Berita Acara Hasil Pengukuran Arah Kiblat (15 menit), diparaf Kepala Seksi Bimas Islam (5 menit), ditandatangani Kepala Kantor Kemenag (5 menit), dan distempel/cap dinas (5 menit) hingga terbitnya Berita Acara Hasil Pengukuran Arah Kiblat.

Catatan: Layanan ini terkait dengan SOP Surat Masuk dan Forum Kerukunan Umat Beragama (FKUB). Untuk jadwal turun lapangan maupun informasi teknis lainnya, silakan hubungi Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare.',
      'Untuk mengajukan Pengukuran Arah Kiblat Masjid/Mushollah di Seksi Bimas Islam Kantor Kemenag Kota Parepare (SOP B-48/2024), pemohon menyerahkan Surat Permohonan beserta kelengkapan dokumen untuk diverifikasi dan diterbitkan Surat Tugas oleh Kepala Kantor Kemenag (proses administrasi awal 35 menit). Selanjutnya petugas melakukan pengukuran di lokasi selama 1 hari menggunakan alat ukur Qiblat Tracker dan GPS Lokasi, lalu menerbitkan Berita Acara Hasil Pengukuran Arah Kiblat yang ditandatangani Kepala Kantor dan distempel dinas (30 menit pascapengukuran). Rincian lampiran dokumen dan penjadwalan dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kemenag Kota Parepare.'
    ]),
  ('Pengalihan Layanan Haji & Umrah',
    ARRAY[
      'bagaimana cara daftar haji reguler',
      'apa syarat pendaftaran haji di kemenag',
      'alur pendaftaran porsi haji kemenag parepare',
      'syarat buka porsi haji',
      'dokumen daftar haji',
      'bagaimana syarat pelimpahan nomor porsi haji',
      'pelimpahan porsi haji karena meninggal',
      'syarat ganti nomor porsi haji yang sakit permanen',
      'waris porsi haji',
      'bagaimana syarat rekomendasi paspor umrah dan haji',
      'minta surat rekomendasi paspor umroh',
      'syarat rekomendasi paspor kemenag',
      'layanan haji dan umrah di kemenag parepare',
      'apakah daftar haji masih di kantor kemenag',
      'alamat kantor kementerian haji dan umrah kemenhaj kota parepare',
      'daftar haji sekarang di mana'
    ],
    ARRAY[
      'Informasi Layanan Haji dan Umrah (berdasarkan PMHU Nomor 1–2 Tahun 2025 tentang Organisasi dan Tata Kerja, PMHU Nomor 3 Tahun 2025 tentang Penyelenggaraan Haji Reguler, dan PMHU Nomor 4 Tahun 2025 tentang Haji Khusus dan Umrah):
• Seluruh layanan penyelenggaraan haji dan umrah—termasuk pendaftaran porsi haji reguler, pelimpahan nomor porsi, haji khusus, umrah, dan layanan terkait lainnya—kini tidak lagi ditangani oleh Kantor Kementerian Agama Kota Parepare.
• Kewenangan penyelenggaraan layanan haji dan umrah saat ini sepenuhnya berada di bawah Kementerian Haji dan Umrah.
• Untuk informasi persyaratan, prosedur, dan layanan lebih lanjut, masyarakat dapat menghubungi Kantor Kementerian Haji dan Umrah (Kemenhaj) Kota Parepare di Jl. Cendana No. 22 A, Bumi Harapan, Kec. Bacukiki Barat, Kota Parepare, Sulawesi Selatan 91121, atau melalui saluran resmi Kementerian Haji dan Umrah.'
    ]),
  ('Pendidikan Madrasah',
    ARRAY[
      'bagaimana cara mengajukan izin pendirian madrasah baru',
      'alur izin operasional madrasah di kemenag parepare',
      'prosedur pendirian madrasah atau ra baru',
      'cara mengurus izin operasional ra mi mts ma baru',
      'berapa lama proses pengajuan izin pendirian madrasah',
      'bagaimana alur verifikasi pendirian madrasah baru',
      'izin operasional madrasah baru diajukan ke mana',
      'pengajuan izin pendirian madrasah di seksi penmad',
      'syarat bikin atau mendirikan madrasah ra mi mts ma baru'
    ],
    ARRAY[
      'Alur pengajuan izin pendirian atau operasional madrasah/RA baru di Seksi Pendidikan Madrasah Kantor Kemenag Kota Parepare (berdasarkan PMA Nomor 90 Tahun 2013, PMA Nomor 14 Tahun 2014, Keputusan Dirjen Pendis Nomor 1385 Tahun 2013, dan SOP Nomor B-32/Kk.21.16/1/OT.01.3/10/2024):
1. Pemohon (Madrasah/RA) menyerahkan dokumen permohonan izin pendirian sesuai petunjuk teknis (Juknis) kepada petugas Seksi Pendidikan Madrasah untuk mendapatkan Surat Tanda Terima (30 menit).
2. Petugas memeriksa dokumen permohonan dan melaksanakan verifikasi lapangan apabila diperlukan (waktu proses 3 hari).
3. Seksi Pendidikan Madrasah melaksanakan rapat pertimbangan dan persetujuan permohonan izin pendirian madrasah (20 menit).
4. Petugas menginput hasil rapat serta mencetak Berita Acara dan Nota Dinas (10 menit) untuk ditandatangani oleh Kepala Kantor (5 menit).
5. Dokumen permohonan beserta Berita Acara dan Nota Dinas yang telah ditandatangani Kepala Kantor dikirim ke Bagian/Seksi Kelembagaan Kanwil Kemenag (5 menit), dan salinannya diarsipkan.',
      'Prosedur pengajuan izin pendirian/operasional madrasah atau RA baru melalui Kantor Kemenag Kota Parepare (SOP Nomor B-32/Kk.21.16/1/OT.01.3/10/2024):
• Menyerahkan berkas permohonan izin pendirian madrasah sesuai Juknis ke Seksi Pendidikan Madrasah untuk penerbitan Surat Tanda Terima.
• Pemeriksaan berkas dan verifikasi lapangan (bila diperlukan) memakan waktu sekitar 3 hari.
• Dilanjutkan rapat pertimbangan/persetujuan, penyusunan Berita Acara, dan penandatanganan Nota Dinas oleh Kepala Kantor Kemenag Kota Parepare.
• Seluruh dokumen permohonan dan Nota Dinas selanjutnya diteruskan ke Bagian/Seksi Kelembagaan Kanwil Kemenag.
• Rincian kelengkapan berkas mengacu pada Petunjuk Teknis (Keputusan Dirjen Pendis Nomor 1385 Tahun 2013) dan dapat dikonfirmasi langsung ke Seksi Pendidikan Madrasah.'
    ]),
  ('Pendidikan Madrasah',
    ARRAY[
      'bagaimana alur pengajuan ampra tunjangan profesi guru',
      'cara mengurus tunjangan profesi guru madrasah di kemenag parepare',
      'prosedur pengajuan tpg di seksi penmad',
      'alur pengajuan ampra insentif guru non pns',
      'cara mengurus insentif guru madrasah non pns',
      'berapa lama proses pengajuan ampra tunjangan guru di kemenag',
      'pengajuan tunjangan profesi guru dikirim ke bagian mana',
      'alur pencairan ampra tpg dan insentif guru madrasah'
    ],
    ARRAY[
      'Alur pengajuan ampra Tunjangan Profesi Guru (TPG) dan Insentif Guru Non-PNS di Seksi Pendidikan Madrasah Kantor Kemenag Kota Parepare (berdasarkan SOP Nomor B-38/Kk.21.16/1/OT.01.3/10/2024 dan Nomor B-33/Kk.21.16/1/OT.01.3/10/2024):
1. Petugas/Verifikator Seksi Pendidikan Madrasah menerima dan memverifikasi dokumen berkas pengajuan (5 menit).
2. Kepala Seksi (Kasi/Validator) menerima dan memvalidasi berkas yang telah diverifikasi (5 menit).
3. Petugas menginput daftar nama penerima tunjangan/insentif yang berkasnya telah divalidasi (20 menit) lalu menyusun ampra penerima (10 menit).
4. Kepala Seksi memeriksa dan membubuhkan paraf pada ampra (5 menit).
5. Pejabat Pembuat Komitmen (PPK) menandatangani ampra yang akan diajukan ke bagian pencairan (5 menit).
6. Petugas mengirimkan ampra yang telah ditandatangani ke Bagian Keuangan untuk proses pengajuan pencairan pembayaran (5 menit), lalu mengarsipkan salinan ampra dan dokumennya (15 menit).',
      'Prosedur pengajuan ampra Tunjangan Profesi Guru (TPG) dan Insentif Guru Non-PNS melalui Seksi Pendidikan Madrasah Kemenag Kota Parepare (SOP Nomor B-38 dan B-33/Kk.21.16/1/OT.01.3/10/2024):
• Berkas pengajuan diverifikasi oleh petugas Seksi Pendidikan Madrasah dan divalidasi oleh Kepala Seksi.
• Nama penerima yang lolos validasi diinput untuk pembuatan ampra, diparaf Kepala Seksi, dan ditandatangani oleh PPK.
• Ampra selanjutnya dikirim ke Bagian Keuangan untuk proses pencairan pembayaran (total waktu pemrosesan administrasi ampra di Seksi Pendidikan Madrasah sekitar 55 menit hingga dikirim ke Bagian Keuangan, ditambah 15 menit pengarsipan).
• Rincian kelengkapan berkas pengajuan dan jadwal periode pencairan dapat dikonfirmasi langsung ke Seksi Pendidikan Madrasah.'
    ]),
  ('Pengalihan Layanan Produk Halal',
    ARRAY[
      'bagaimana cara daftar sertifikasi halal gratis',
      'syarat sertifikat halal gratis sehati sehati umkm',
      'cara mengajukan sertifikasi halal di kemenag parepare',
      'pendaftaran produk halal self declare',
      'layanan sertifikasi halal di kemenag parepare',
      'apakah sertifikasi halal masih diurus di kantor kemenag',
      'bikin label sertifikat halal umkm makanan masih di kemenag atau bpjph'
    ],
    ARRAY[
      'Informasi Layanan Sertifikasi & Jaminan Produk Halal (berdasarkan Peraturan Presiden Nomor 153 Tahun 2024 tentang Badan Penyelenggara Jaminan Produk Halal dan UU Nomor 33 Tahun 2014 tentang Jaminan Produk Halal):
• Penyelenggaraan layanan jaminan produk halal—termasuk pendaftaran sertifikasi halal reguler maupun skema pernyataan pelaku usaha (self-declare / SEHATI), penerbitan, pembaruan, dan pencabutan sertifikat halal—kini tidak lagi menjadi kewenangan langsung Kantor Kementerian Agama Kota Parepare.
• Sejak berlakunya Perpres Nomor 153 Tahun 2024, kewenangan penyelenggaraan jaminan produk halal sepenuhnya berada di bawah Badan Penyelenggara Jaminan Produk Halal (BPJPH) sebagai Lembaga Pemerintah Nonkementerian (LPNK) tersendiri.
• Aparatur Kementerian Agama di daerah hanya berperan dalam dukungan edukasi dan sosialisasi kesadaran halal kepada masyarakat.
• Untuk informasi persyaratan, pendaftaran, pendampingan PPH, dan layanan sertifikasi halal lebih lanjut, masyarakat dan pelaku usaha dapat mengakses portal resmi BPJPH di bpjph.halal.go.id atau aplikasi SIHALAL (ptsp.halal.go.id), maupun menghubungi saluran layanan resmi BPJPH.'
    ]),
  ('Rumah Ibadah',
    ARRAY[
      'bagaimana syarat rekomendasi pendirian rumah ibadah',
      'surat rekomendasi pembangunan gereja masjid pura vihara',
      'izin mendirikan rumah ibadah kemenag parepare',
      'izin mendirikan masjid atau gereja',
      'syarat membangun rumah ibadah',
      'bagaimana cara mengurus surat rekomendasi pendirian masjid di kemenag parepare',
      'alur penerbitan rekomendasi pendirian masjid di seksi bimas islam',
      'berapa lama proses pembuatan surat rekomendasi pendirian masjid',
      'dokumen permohonan rekomendasi pembangunan masjid baru di parepare',
      'siapa yang menandatangani surat rekomendasi pendirian masjid kemenag parepare',
      'keterkaitan fkub dan aplikasi simas dalam rekomendasi pendirian masjid',
      'prosedur mengajukan surat rekomendasi izin bangun masjid di kemenag parepare'
    ],
    ARRAY[
      'Layanan Penerbitan Rekomendasi Pendirian Masjid pada Seksi Bimbingan Masyarakat (Bimas) Islam Kantor Kemenag Kota Parepare (SOP Nomor B-40/Kk.21.16/1/OT.01.3/10/2024) mengacu pada Peraturan Bersama Menteri Agama dan Menteri Dalam Negeri Nomor 9 Tahun 2006 dan Nomor 8 Tahun 2006 tentang Pendirian Rumah Ibadat serta terkait dengan Forum Kerukunan Umat Beragama (FKUB) dan Aplikasi SIMAS:

• Kelengkapan Utama: Surat Permohonan dan Kelengkapan Dokumen sesuai ketentuan PBM No. 9 & 8 Tahun 2006 (rincian daftar lampiran dokumen dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare).
• Alur & Mutu Waktu Layanan (Total 40 Menit):
  1. Penerimaan & Cek Berkas (5 menit): Staf menerima surat permohonan, memeriksa kelengkapan berkas (checklist), dan menyerahkannya kepada Penyusun.
  2. Verifikasi Berkas (10 menit): Penyusun memeriksa dan memverifikasi kelengkapan berkas, lalu menyerahkannya kepada Kepala Seksi Bimas Islam.
  3. Persetujuan Berkas (5 menit): Kepala Seksi Bimas Islam memeriksa hasil verifikasi berkas dan memberi paraf persetujuan (acc).
  4. Pembuatan Konsep Surat (5 menit): Penyusun membuat konsep Surat Rekomendasi Pendirian Masjid.
  5. Paraf Persetujuan Surat (5 menit): Kepala Seksi Bimas Islam memberi paraf persetujuan pada konsep Surat Rekomendasi.
  6. Penandatanganan (5 menit): Kepala Kantor Kemenag Kota Parepare menandatangani Surat Rekomendasi Pendirian Masjid.
  7. Pengesahan Akhir (5 menit): Staf membubuhkan stempel/cap dinas hingga terbitnya Surat Rekomendasi Pendirian Masjid.

Catatan: SOP di atas berlaku khusus untuk permohonan rekomendasi pendirian Masjid di Seksi Bimas Islam. Untuk rincian dokumen persyaratan pendirian Masjid maupun pengurusan rekomendasi pendirian rumah ibadah agama lain (Gereja, Pura, Vihara, dan lainnya), silakan menghubungi PTSP Kantor Kemenag Kota Parepare serta berkoordinasi dengan FKUB Kota Parepare.',
      'Pengurusan Surat Rekomendasi Pendirian Masjid di Seksi Bimas Islam Kantor Kemenag Kota Parepare (SOP B-40/2024; mengacu PBM Menteri Agama & Mendagri No. 9 & 8 Tahun 2006) dilakukan dengan menyerahkan Surat Permohonan beserta kelengkapan dokumen untuk diperiksa Staf, diverifikasi Penyusun, diparaf Kepala Seksi Bimas Islam, dibuatkan surat rekomendasi, ditandatangani Kepala Kantor Kemenag, dan distempel dinas dengan total mutu waktu 40 menit. Layanan ini terkait dengan FKUB dan Aplikasi SIMAS. Untuk rincian daftar lampiran berkas maupun pengajuan rekomendasi pendirian rumah ibadah selain masjid, silakan konfirmasi langsung ke PTSP Kemenag Kota Parepare dan FKUB Kota Parepare.'
    ]),
  ('Jam Operasional',
    ARRAY[
      'kapan jam pelayanan ppid buka',
      'jadwal buka kantor kemenag parepare',
      'jam kerja pelayanan ppid kementerian agama',
      'hari apa saja kantor kemenag buka',
      'jam buka ptsp kemenag',
      'kantor kemenag buka hari sabtu atau tidak'
    ],
    ARRAY[
      'Jadwal operasional Meja Pelayanan Terpadu Satu Pintu (PTSP) & PPID Kemenag Kota Parepare:
• Senin s.d. Kamis: Pukul 07.30 - 16.00 WITA (Istirahat pukul 12.00 - 13.30 WITA)
• Jumat: Pukul 07.30 - 16.30 WITA (Istirahat pukul 11.30 - 13.30 WITA)
• Sabtu, Minggu, & Libur Nasional: Tutup / Libur'
    ]),
  ('Saluran Pengaduan',
    ARRAY[
      'bagaimana cara lapor pengaduan di kemenag parepare',
      'nomor kontak pengaduan kemenag',
      'layanan lapor pungli atau ketidakpuasan layanan',
      'saluran aspirasi dan pengaduan masyarakat',
      'kotak saran dan pengaduan ada di mana',
      'mau lapor pungli di kantor kemenag',
      'bagaimana alur pelayanan aduan masyarakat di kemenag parepare',
      'apakah bisa menyampaikan pengaduan secara online atau telepon',
      'cara melapor keluhan pelayanan petugas atau aduan masyarakat'
    ],
    ARRAY[
      'Saluran dan alur pelayanan aduan masyarakat di Kantor Kemenag Kota Parepare (berdasarkan UU Nomor 25 Tahun 2009, PP Nomor 96 Tahun 2012, dan SOP Nomor B-1860/Kk.21.16/1/OT.01.3/11/2026):
1. Masyarakat dapat menyampaikan aduan secara tatap muka, melalui telepon, atau secara daring melalui Petugas Front Office (FO) PTSP, maupun melalui Kotak Saran/Aduan.
2. Petugas mencatat aduan dalam Formulir Aduan Masyarakat dan memberikan tanda terima atau konfirmasi penerimaan aduan kepada pengadu.
3. Petugas menganalisis substansi aduan untuk menentukan langkah awal dan estimasi waktu penyelesaian (untuk isu strategis/sensitif akan ditangani oleh pimpinan).
4. Hasil penyelesaian aduan disampaikan kembali kepada pengadu secara langsung, melalui surat, atau secara daring.'
    ]),
  ('Kontak & Alamat',
    ARRAY[
      'di mana alamat kantor kemenag kota parepare',
      'lokasi kantor kemenag parepare',
      'nomor telepon kemenag parepare',
      'nomor whatsapp ppid kemenag',
      'kontak ppid kemenag parepare',
      'email ppid kemenag'
    ],
    ARRAY[
      'Kantor Kementerian Agama Kota Parepare beralamat di Jl. Jend. Sudirman No. 31, Parepare.
Kontak resmi (telepon/WhatsApp/email) dapat dilihat pada halaman Hubungi Kami.'
    ]),
  ('Kepegawaian / SIMPEL SDM',
    ARRAY[
      'apa itu layanan simpel sdm kemenag parepare',
      'kepanjangan simpel sdm dan layanan apa saja yang tersedia',
      'bagaimana alur pengajuan layanan kepegawaian di simpel sdm',
      'bagaimana cara mengurus berkas kepegawaian secara online di kemenag parepare',
      'apakah dokumen simpel sdm harus scan asli dan disahkan atasan',
      'apakah layanan kepegawaian simpel sdm dipungut biaya',
      'apakah simpel sdm bisa diakses lewat hp 24 jam',
      'jam pelayanan dan verifikasi berkas simpel sdm',
      'siapa yang memverifikasi berkas kepegawaian di simpel sdm',
      'layanan apa saja yang bisa diakses pegawai pppk di simpel sdm',
      'daftar layanan kepegawaian khusus pns di simpel sdm',
      'apakah masyarakat umum bisa mengakses simpel sdm',
      'kenapa tombol formulir di simpel sdm belum dibuka atau ditutup',
      'layanan simpel sdm mana saja yang formulirnya sedang tutup',
      'formulir simpel sdm tidak bisa dibuka kapan dibuka lagi',
      'kontak jika ada kendala atau usulan mendesak berkas kepegawaian simpel sdm'
    ],
    ARRAY[
      'Informasi Layanan Kepegawaian SIMPEL SDM (Sistem Pelayanan Informasi Manajemen Pelayanan Sumber Daya Manusia) Subbagian Tata Usaha Kantor Kemenag Kota Parepare (22 Layanan):
• Biaya & Jam Layanan: Seluruh layanan Bebas Biaya (Rp0 / Tanpa Pungli). Pengajuan daring terbuka 24 jam dari perangkat apa pun, sedangkan jam pelayanan dan verifikasi berkas oleh Tim Analis Kepegawaian berlangsung Senin–Kamis, pukul 08.00–16.00 WITA. Jumat pukul 08.30-16.30 WITA.
• Alur Pengajuan (3 Langkah):
  1. Baca Panduan: Unduh panduan dan syarat berkas melalui tautan Google Drive pada kartu layanan.
  2. Siapkan Dokumen: Pindai (scan) dokumen asli yang telah ditandatangani dan disahkan atasan langsung (Kepala Madrasah / Kepala KUA / Kepala Seksi).
  3. Kirim Daring: Isi formulir dan unggah berkas melalui tautan formulir daring yang tersedia.
• Sasaran Layanan:
  - Khusus PNS: A.1–A.11 dan B.1 (serta layanan bersama PNS/PPPK/ASN).
  - Pegawai PPPK: A.12 (Pemberhentian PPPK), B.2 (Blanko Cuti), C.2 (LCKB), C.4 (Lupa Absen), C.1 (Konsultasi), C.5 (Perbaikan Data ASN), C.6 (Simpeg5), C.7 (Layanan Lainnya), dan C.8 (Laporan Penilaian Kinerja 2026).
  - Masyarakat Umum: C.3 (Survei Kepuasan Layanan Masyarakat / SKM).
• Status Formulir:
  - Dibuka/Aktif: A.1–A.8, B.1, C.1–C.4, dan C.8.
  - Unduh Blanko Saja (Tanpa Formulir Unggah): B.2 (Surat Cuti).
  - Ditutup / Belum Dibuka Sementara: A.9 (Mutasi), A.10 (Pengisian Jabatan), A.11 (Inpassing JF PJPH), A.12 (Pemberhentian PPPK), C.5 (Perbaikan Data ASN), C.6 (Simpeg5), dan C.7 (Layanan Lainnya). Pengguna tetap dapat mengunduh panduan atau menghubungi Meja Layanan PTSP Kemenag Kota Parepare pada hari dinas / halaman /kontak untuk kendala teknis, usulan mendesak, atau jadwal pembukaan formulir.',
      'SIMPEL SDM (Sistem Pelayanan Informasi Manajemen Pelayanan Sumber Daya Manusia) adalah layanan kepegawaian daring Subbagian Tata Usaha Kemenag Kota Parepare (22 layanan) yang gratis (Rp0 / Tanpa Pungli) dan dapat diakses 24 jam, dengan verifikasi berkas pada Senin–Jumat pukul 08.00–15.00 WITA. Cukup ikuti 3 langkah: unduh panduan syarat di Google Drive, siapkan scan dokumen asli yang disahkan atasan langsung (Kepala Madrasah/KUA/Seksi), lalu unggah lewat formulir daring. Layanan aktif mencakup A.1–A.8, B.1, C.1–C.4, C.8 (dan B.2 khusus unduh blanko cuti), sedangkan A.9–A.12 serta C.5–C.7 saat ini formulirnya ditutup sementara—untuk jadwal pembukaan atau kendala mendesak, hubungi Meja Layanan PTSP atau halaman /kontak.'
    ]),
  ('Kepegawaian / SIMPEL SDM',
    ARRAY[
      'bagaimana syarat usul kenaikan pangkat pns di kemenag parepare',
      'berkas kenaikan pangkat jft struktural dan penyesuaian ijazah',
      'jadwal periode kenaikan pangkat pns bkn di simpel sdm',
      'cara mengajukan kenaikan jenjang jabatan fungsional di kemenag',
      'bagaimana cara mengurus peninjauan masa kerja pmk pns',
      'syarat usul pencantuman gelar akademik s1 s2 s3 pns',
      'cara mengajukan pencantuman gelar profesi gr guru profesional',
      'bagaimana cara mengurus surat keterangan memiliki ijazah skmi',
      'prosedur pengajuan tugas belajar dan izin belajar pns kemenag',
      'cara izin belajar untuk guru madrasah di kemenag parepare',
      'bagaimana cara mengurus usul pensiun pns bup atau janda duda',
      'syarat dan cara pengajuan mutasi pegawai pns kemenag parepare',
      'apakah formulir usul mutasi dan pengisian jabatan sudah dibuka',
      'cara mengajukan inpassing jabatan fungsional pjph halal',
      'bagaimana cara usul pemberhentian pppk di simpel sdm',
      'apakah formulir pemberhentian pppk sudah tersedia',
      'cara daftar usul satyalancana karya satya slks 10 20 30 tahun',
      'syarat pengajuan tanda kehormatan satyalancana pns kemenag',
      'Bagaimana syarat usul kenaikan pangkat PNS di Kemenag Parepare dan layanan SIMPEL SDM lainnya?'
    ],
    ARRAY[
      'Layanan Pengembangan Karir, Kepangkatan, Pensiun, Pemberhentian, dan Penghargaan pada SIMPEL SDM Subbagian Tata Usaha Kantor Kemenag Kota Parepare (Bebas Biaya / Rp0):

• Layanan Formulir Dibuka / Aktif (Khusus PNS):
  1. A.1 — Usul Kenaikan Pangkat (KP) PNS: Periode BKN (Februari, April, Juni, Agustus, Oktober, Desember).
     - JFT: Surat Pengantar Satker, PAK Gabungan Konvensional/Integrasi/Konversi (2023–2026), SK Pangkat Terakhir, SKP 2 tahun terakhir yang sinkron dari E-Kinerja ke SIASN.
     - Struktural & Pelaksana: Surat Pengantar, SK Terakhir, SK Jabatan Terakhir, SK Pelantikan (khusus struktural), SKP 2 tahun terakhir.
     - Penyesuaian Ijazah: Surat Pengantar, Ijazah & Transkrip Nilai, tangkapan layar Forlap Dikti/PDDikti, SK Izin/Tugas Belajar, SK Pangkat Terakhir, Sertifikat Akreditasi Prodi, STL Ujian Penyesuaian Ijazah, dan Uraian Tugas ditandatangani Kepala Kantor Kemenag.
  2. A.2 — Kenaikan Jenjang Jabatan Fungsional: Bagi Pejabat Fungsional yang memenuhi Angka Kredit (AK) dan lulus Uji Kompetensi.
  3. A.3 — Pencantuman Gelar Akademik: Pengesahan gelar S1/S2/S3 yang diperoleh setelah pengangkatan pertama sebagai PNS.
  4. A.4 — Pencantuman Gelar Profesi: Pencatatan gelar profesi pendidik/fungsional (misal: Gr. / Guru Profesional).
  5. A.5 — Usul Pensiun PNS: Penetapan SK pensiun (BUP, Janda/Duda, atau Atas Permintaan Sendiri).
  6. A.6 — Surat Keterangan Memiliki Ijazah (SKMI): Pengganti izin belajar bagi PNS yang lulus S1 sebelum diangkat CPNS/PNS.
  7. A.7 — Tugas Belajar & Izin Belajar: Rekomendasi studi dan izin melanjutkan pendidikan formal bagi pegawai kantor dan guru madrasah.
  8. A.8 — Peninjauan Masa Kerja (PMK): Perhitungan kembali masa kerja relevan sebelum diangkat CPNS untuk penyesuaian pangkat dan gaji pokok.
  9. B.1 — Satyalancana Karya Satya (SLKS): Usul tanda kehormatan Presiden RI atas pengabdian terus-menerus selama 10, 20, atau 30 tahun.

• Layanan Formulir Ditutup / Belum Dibuka Sementara:
  - A.9 — Usul Mutasi Pegawai (PNS): Mengacu Keputusan Sekjen Kemenag Nomor 40 Tahun 2024.
  - A.10 — Pengisian Jabatan (PNS): Penempatan jabatan fungsional, pelaksana, atau struktural.
  - A.11 — Inpassing JF PJPH (PNS): Penyetaraan ke Jabatan Fungsional Penyelenggara Jaminan Produk Halal (mengacu SE Kepala BPJPH, pengalaman minimal 2 tahun kumulatif).
  - A.12 — Usul Pemberhentian PPPK (Khusus PPPK): Karena berakhirnya perjanjian kerja, permohonan sendiri, atau sebab lain (tautan PDF panduan juga masih dalam tahap pembaruan).

• Cara Pengajuan: Buka halaman SIMPEL SDM pada portal PPID Kemenag Kota Parepare, pilih kartu layanan sesuai kode di atas untuk mengunduh PDF panduan syarat dan mengakses formulir daring. Untuk layanan yang formulirnya ditutup sementara, silakan pelajari panduan terlebih dahulu atau hubungi Meja Layanan PTSP Subbagian Tata Usaha (Senin–Jumat, 08.00–15.00 WITA) / halaman /kontak.',
      'Pengurusan pengembangan karir, kepangkatan, pensiun, pemberhentian, dan penghargaan dilakukan secara gratis (Rp0) melalui halaman SIMPEL SDM portal PPID Kemenag Kota Parepare. Layanan yang formulirnya dibuka (khusus PNS) meliputi: A.1 Kenaikan Pangkat (periode BKN Feb/Apr/Jun/Agu/Okt/Des), A.2 Kenaikan Jenjang JF, A.3 Pencantuman Gelar Akademik (S1–S3), A.4 Pencantuman Gelar Profesi (Gr.), A.5 Pensiun PNS (BUP/Janda-Duda/APS), A.6 SKMI, A.7 Tugas/Izin Belajar, A.8 Peninjauan Masa Kerja (PMK), dan B.1 Satyalancana Karya Satya (10/20/30 tahun). Sementara A.9 Mutasi, A.10 Pengisian Jabatan, A.11 Inpassing JF PJPH, dan A.12 Pemberhentian PPPK formulirnya sedang ditutup sementara—unduh panduannya di kartu layanan SIMPEL SDM atau hubungi Meja Layanan PTSP pada Senin–Jumat pukul 08.00–15.00 WITA.'
    ]),
  ('Kepegawaian / SIMPEL SDM',
    ARRAY[
      'bagaimana cara mengajukan cuti pns dan pppk di kemenag parepare',
      'di mana unduh format blanko surat cuti tahunan sakit melahirkan',
      'syarat dan blanko cuti alasan penting atau cuti besar asn',
      'apakah pengajuan cuti di simpel sdm memakai formulir online',
      'bagaimana cara unggah laporan capaian kinerja bulanan lckb',
      'link portal upload lckb guru madrasah dan pegawai kemenag parepare',
      'format baku laporan kinerja bulanan lckb pns dan pppk',
      'saya lupa absen di aplikasi pusaka apa yang harus dilakukan',
      'di mana unduh format surat keterangan lupa absen pns dan pppk',
      'cara mengurus kendala teknis presensi online pusaka kemenag',
      'surat pertanggungjawaban lupa absen guru madrasah disahkan siapa',
      'kapan batas waktu pengumpulan laporan penilaian kinerja 2026',
      'cara unggah laporan penilaian kinerja periodik triwulan dan tahunan 2026',
      'link upload dokumen skp dan penilaian kinerja asn kemenag parepare',
      'batas akhir setor laporan penilaian kinerja triwulan di simpel sdm',
      'minta link unduh form blanko surat cuti tahunan pns dan pppk'
    ],
    ARRAY[
      'Layanan Administrasi Rutin Pegawai pada SIMPEL SDM Subbagian Tata Usaha Kantor Kemenag Kota Parepare (Bebas Biaya / Rp0, verifikasi Senin–Jumat pukul 08.00–15.00 WITA):

1. B.2 — Format Permohonan Surat Cuti (PNS & PPPK):
   • Menyediakan template blanko resmi permohonan cuti (Cuti Tahunan, Sakit, Alasan Penting, Melahirkan, dan Besar) sesuai Peraturan BKN No. 24/2017 & No. 7/2021.
   • Layanan ini hanya menyediakan unduhan format blanko (tanpa formulir unggah daring terpisah). Unduh blanko, lengkapi, dan minta pengesahan atasan langsung (Kepala Madrasah / Kepala KUA / Kepala Seksi).
   • Unduh Blanko Cuti: https://drive.google.com/drive/folders/1UAdx1xtEzcZTqmQjGynzlVS9VwOmM6If

2. C.2 — Unggah Laporan Capaian Kinerja Bulanan / LCKB (PNS & PPPK — Dibuka):
   • Pengunggahan digital laporan realisasi kinerja bulanan bagi pejabat fungsional, guru madrasah, dan pelaksana teknis.
   • Format Baku LCKB (PDF): https://drive.google.com/file/d/1RqGRj-NwnM3CuThOzx1M0HSM6MdZLxv2/view?usp=sharing
   • Portal Unggah LCKB: https://docs.google.com/forms/d/1g43y26ZJqC3Jt33K8xSgpcXHkm4cllFB23ccS3R6JAI/edit

3. C.4 — Format Surat Keterangan Lupa Absen (PNS & PPPK — Dibuka):
   • Template resmi surat pertanggungjawaban bukti kehadiran bagi pegawai atau guru madrasah yang lupa absen atau mengalami kendala teknis pada aplikasi presensi elektronik (Pusaka / Presensi Online), untuk diisi dan disahkan atasan langsung.
   • Unduh Format Surat Lupa Absen (Google Docs): https://docs.google.com/document/d/1DEoWj5mDrTXZhgjAkwdPH5Tg03TyLhij/edit?usp=sharing&ouid=112206925890698995511&rtpof=true&sd=true
   • Registrasi Jadwal Konsultasi: https://forms.gle/7pctp7yoxTeCKo5F6

4. C.8 — Laporan Penilaian Kinerja Periodik/Triwulan & Tahunan 2026 (Seluruh ASN — Dibuka):
   • Pelaporan penyelesaian penilaian kinerja untuk monitoring, evaluasi, dan pengarsipan. Batas waktu pelaporan paling lambat 1 bulan setelah masa penilaian berakhir.
   • Ketentuan SKP (PDF): https://drive.google.com/file/d/1m-KuDE1Df8Eq-SGkPamt4aDPO6brFy-K/view?usp=sharing
   • Formulir Unggah Dokumen: https://docs.google.com/forms/d/e/1FAIpQLSc2unuG3GaGFjbJ4q1jtu1cWgrFYFkVQxiaANfYdoiqlWbKiw/viewform',
      'Untuk layanan rutin PNS & PPPK melalui SIMPEL SDM Kemenag Kota Parepare (gratis / Rp0):
• Surat Cuti (B.2): Unduh format blanko cuti (Tahunan, Sakit, Alasan Penting, Melahirkan, Besar) di Google Drive SIMPEL SDM (tanpa formulir unggah daring terpisah) lalu sahkan ke atasan langsung.
• LCKB Bulanan (C.2): Unduh format baku LCKB dan unggah laporan kinerja bulanan melalui portal unggah LCKB (formulir dibuka).
• Lupa Absen Pusaka (C.4): Unduh template Surat Keterangan Lupa Absen (Google Docs) untuk disahkan atasan langsung; jika perlu bantuan, tersedia tautan registrasi jadwal konsultasi.
• Laporan Penilaian Kinerja 2026 (C.8): Unggah laporan penilaian kinerja periodik/triwulan dan tahunan 2026 paling lambat 1 bulan setelah masa penilaian berakhir melalui formulir C.8 (formulir dibuka).
Seluruh tautan panduan dan formulir tersedia di halaman SIMPEL SDM portal PPID Kemenag Kota Parepare.'
    ]),
  ('Kepegawaian / SIMPEL SDM',
    ARRAY[
      'bagaimana cara daftar konsultasi teknis kepegawaian di simpel sdm',
      'link registrasi jadwal konsultasi berkas kepegawaian subbag tu',
      'pendampingan teknis hambatan berkas dan regulasi asn kemenag parepare',
      'cara mengajukan perbaikan data profil asn di simpel sdm',
      'bagaimana mengatasi anomali atau sinkronisasi data kepegawaian asn',
      'apakah formulir perbaikan data asn di simpel sdm sudah dibuka',
      'daftar bukti dukung untuk perbaikan data kepegawaian asn',
      'cara mengatasi kendala data belum sinkron di simpeg5 kemenag',
      'bagaimana mengajukan penyesuaian simpeg5 di kemenag parepare',
      'apakah formulir penyesuaian simpeg5 sudah dibuka',
      'bagaimana jika layanan kepegawaian yang saya cari tidak ada di daftar simpel sdm',
      'cara mengakses bantuan layanan kepegawaian lainnya di simpel sdm',
      'di mana link mengisi survei kepuasan masyarakat skm kepegawaian kemenag parepare',
      'bagaimana cara mengisi kuesioner survei kepuasan layanan skm',
      'link penilaian mutu layanan kepegawaian skm setjen kemenag',
      'apakah masyarakat umum bisa mengisi survei kepuasan layanan simpel sdm',
      'mau isi survei kepuasan masyarakat skm pelayanan kepegawaian'
    ],
    ARRAY[
      'Layanan Konsultasi Teknis, Perbaikan Data ASN, Simpeg5, Layanan Lainnya, dan Survei Kepuasan Masyarakat pada SIMPEL SDM Subbagian Tata Usaha Kantor Kemenag Kota Parepare (Bebas Biaya / Rp0, jam pelayanan & verifikasi Senin–Jumat pukul 08.00–15.00 WITA):

• Layanan Formulir Dibuka / Aktif:
  1. C.1 — Konsultasi & Pendampingan Teknis Kepegawaian (Seluruh ASN):
     - Fasilitas konsultasi tatap muka atau daring bersama tim Subbagian Tata Usaha terkait hambatan berkas kepegawaian, verifikasi data, dan regulasi ASN.
     - SOP Konsultasi Teknis (PDF): https://drive.google.com/file/d/13Lnh4yRnBaGkVLjAHl5FQozGPG2faqJi/view?usp=sharing
     - Registrasi Jadwal Konsultasi: https://docs.google.com/forms/d/e/1FAIpQLSdFmsHeoGKeBsR4XtHsB5WdJUhh42HPi8yTb5xfiuq8BiSWPw/viewform?usp=dialog
  2. C.3 — Survei Kepuasan Layanan Masyarakat / SKM (Seluruh Masyarakat):
     - Instrumen survei untuk mengukur mutu, kecepatan, dan transparansi pelayanan kepegawaian Kantor Kemenag Kota Parepare.
     - Cara Pengisian: Akses portal SKM Setjen Kemenag, pilih daftar survei layanan yang sesuai, klik "MULAI ISI SURVEI", isi kuesioner secara objektif, lalu kirim penilaian.
     - Informasi Penilaian SKM (PDF): https://drive.google.com/file/d/1vfRFnVWrHRL4Uq13FqG-evYlggLorzJe/view?usp=sharing
     - Kuesioner Survei SKM: https://skm.go.id/share/instansi/0dc5ab4e-d242-49b3-9755-20739a7f7856/2

• Layanan Formulir Ditutup / Belum Dibuka Sementara (Seluruh ASN):
  3. C.5 — Perbaikan Data ASN: Pemutakhiran, sinkronisasi, dan perbaikan anomali data profil kepegawaian untuk aplikasi kepegawaian nasional.
     - Daftar Bukti Dukung (PDF): https://drive.google.com/file/d/1uFUalk2-oBcyPpik7Ox1MVCdi-YXfZ1R/view?usp=sharing
  4. C.6 — Penyesuaian Simpeg5: Penyelesaian kendala teknis atau penyesuaian data spesifik yang belum tersinkronisasi pada platform Simpeg5 Kementerian Agama.
     - Panduan Kendala Simpeg5 (PDF): https://drive.google.com/file/d/1bNxNXymIdRnOwVmUlsw6q0L6kpWoK08G/view?usp=sharing
  5. C.7 — Layanan Kepegawaian Lainnya: Bantuan pengajuan administrasi kepegawaian yang belum tercantum secara spesifik pada katalog layanan.
     - Ketentuan Layanan Umum (PDF): https://drive.google.com/file/d/1m-KuDE1Df8Eq-SGkPamt4aDPO6brFy-K/view?usp=sharing

• Catatan Layanan Ditutup Sementara (C.5–C.7): Pengguna tetap dapat mempelajari panduan PDF di atas terlebih dahulu atau menghubungi Meja Layanan PTSP / Subbagian Tata Usaha pada hari dinas (Senin–Jumat, 08.00–15.00 WITA) maupun halaman /kontak untuk informasi jadwal pembukaan formulir atau kendala mendesak.',
      'Untuk layanan pendukung pada SIMPEL SDM Kemenag Kota Parepare (gratis / Rp0):
• Dibuka / Aktif: C.1 Konsultasi & Pendampingan Teknis Kepegawaian (tatap muka/daring bersama tim Subbag TU, daftar lewat formulir registrasi jadwal) dan C.3 Survei Kepuasan Layanan Masyarakat / SKM untuk masyarakat umum melalui portal skm.go.id (pilih layanan, klik "MULAI ISI SURVEI", lalu kirim penilaian).
• Formulir Ditutup Sementara: C.5 Perbaikan Data ASN, C.6 Penyesuaian Simpeg5, dan C.7 Layanan Kepegawaian Lainnya saat ini formulir daringnya belum dibuka. Silakan unduh panduan PDF pada kartu layanan SIMPEL SDM atau hubungi Meja Layanan PTSP Subbagian Tata Usaha (Senin–Jumat, 08.00–15.00 WITA) / halaman /kontak untuk jadwal pembukaan maupun bantuan kendala teknis.'
    ]),
  ('PD Pontren',
    ARRAY[
      'bagaimana cara mengurus izin operasional pondok pesantren di kemenag parepare',
      'syarat pengajuan ijop pondok pesantren di seksi pd pontren',
      'alur penerbitan sk izin operasional ponpes kemenag parepare',
      'dokumen apa saja yang diperlukan untuk daftar ijop pondok pesantren',
      'apakah pengajuan ijop pondok pesantren ada verifikasi lapangan',
      'berapa lama proses verifikasi izin operasional pondok pesantren',
      'bagaimana agar pondok pesantren terdaftar resmi di kemenag',
      'apa akibatnya jika pondok pesantren belum memiliki ijop',
      'bagaimana cara mengurus nomor statistik pondok pesantren di kemenag parepare',
      'alur penerbitan sertifikat nomor statistik lembaga di seksi pd pontren',
      'syarat permohonan nomor statistik pesantren mdt dan tpq',
      'cara mengajukan surat permohonan penerbitan nomor statistik lembaga keagamaan',
      'berapa lama proses pembuatan sertifikat nomor statistik di pd pontren',
      'siapa yang menandatangani sertifikat nomor statistik dan sk ijop ponpes',
      'di mana mengajukan izin operasional ponpes dan nomor statistik kemenag parepare'
    ],
    ARRAY[
      'Layanan legalitas lembaga pada Seksi Pendidikan Diniyah dan Pondok Pesantren (PD Pontren) Kantor Kemenag Kota Parepare mencakup penerbitan Izin Operasional (IJOP) Pondok Pesantren dan Sertifikat Nomor Statistik Lembaga:

1. Penerbitan Izin Operasional (IJOP) Pondok Pesantren (SOP Nomor B-92/Kk.21.16/1/OT.01.3/10/2024)
• Penting: Lembaga yang tidak memiliki IJOP tidak dianggap terdaftar di Kementerian Agama.
• Kelengkapan Dasar: Surat usulan penerbitan IJOP, Akta Notaris, dan Profil Pondok Pesantren (rincian dokumen teknis tambahan dapat dikonfirmasi ke Seksi PD Pontren).
• Alur Layanan:
  1. Surat usul penerbitan IJOP dari Pondok Pesantren diterima melalui Staf TU Umum yang telah didisposisi Kasubag TU dan diteruskan ke Kepala Seksi PD Pontren (30 menit/bahan), lalu isi surat dipelajari (30 menit/bahan).
  2. Kepala Seksi menunjuk Tim Verifikasi (30 menit), tim menetapkan jadwal (30 menit), menyampaikan pemberitahuan ke pimpinan pondok (30 menit), dan menyiapkan dokumen verifikasi (30 menit).
  3. Tim melakukan verifikasi langsung ke lokasi Pondok Pesantren (1 hari/bahan).
  4. Hasil verifikasi diperiksa untuk menentukan layak atau tidaknya pondok pesantren diterbitkan izin operasional (60 menit/bahan), lalu dilaporkan (5 menit/bahan).
  5. Jika dinyatakan layak, petugas membuat draf SK Izin Operasional (30 menit/bahan), mengajukan paraf ke Kasi dan Kasubag TU (15 menit/bahan), ditandatangani oleh Kepala Kantor Kemenag (10 menit), kemudian diregistrasi dan disampaikan kepada pimpinan pondok (10 menit).

2. Penerbitan Sertifikat Nomor Statistik Lembaga (SOP Nomor B. 105/Kk.21.16/1/OT.01.3/10/2024)
• Kelengkapan Dasar: Surat permohonan beserta persyaratan Data Lembaga (rincian persyaratan dapat dikonfirmasi langsung ke Seksi PD Pontren).
• Alur Layanan:
  1. Surat permohonan dan persyaratan diterima melalui Staf TU Umum dan diajukan ke Kepala Seksi untuk disposisi (15 menit/bahan).
  2. Petugas membaca dan memeriksa permohonan penerbitan Nomor Statistik (15 menit/bahan), lalu menyusun draf Sertifikat Nomor Statistik (30 menit/bahan).
  3. Draf sertifikat diajukan kepada Kasi dan Kasubag TU untuk diparaf (20 menit/bahan) dan pengambilan nomor surat ke TU Umum (10 menit/bahan).
  4. Sertifikat ditandatangani oleh Kepala Kantor Kemenag (15 menit/bahan), lalu diarsipkan dan disampaikan kepada lembaga pemohon (60 menit/bahan).

Catatan: Penerbitan SK IJOP maupun Sertifikat Nomor Statistik bergantung pada kelengkapan persyaratan serta hasil pemeriksaan/verifikasi kelayakan oleh Seksi PD Pontren.',
      'Pengurusan legalitas lembaga keagamaan di Seksi PD Pontren Kantor Kemenag Kota Parepare meliputi:
• Izin Operasional (IJOP) Pondok Pesantren (SOP B-92/2024): Ajukan surat usulan melalui TU Umum dengan melampirkan minimal Akta Notaris dan Profil Pondok. Tim Verifikasi akan menjadwalkan dan turun langsung ke lokasi (1 hari/bahan) untuk menilai kelayakan; jika layak, SK IJOP disusun, diparaf Kasi & Kasubag TU, dan ditandatangani Kepala Kantor Kemenag. Lembaga tanpa IJOP tidak dianggap terdaftar di Kemenag.
• Penerbitan Nomor Statistik (SOP B. 105/2024): Ajukan surat permohonan beserta persyaratan Data Lembaga melalui TU Umum ke Seksi PD Pontren untuk diperiksa, dibuatkan draf Sertifikat Nomor Statistik, diparaf Kasi & Kasubag TU, hingga ditandatangani Kepala Kantor Kemenag dan diserahkan ke lembaga.
Rincian formulir atau syarat teknis terbaru dapat dikonfirmasi langsung ke Seksi PD Pontren / PTSP Kemenag Kota Parepare.'
    ]),
  ('PD Pontren',
    ARRAY[
      'bagaimana cara mengurus surat rekomendasi proposal bantuan pondok pesantren',
      'syarat pembuatan rekomendasi bantuan lembaga di seksi pd pontren',
      'alur pengajuan surat rekomendasi proposal bantuan ponpes kemenag parepare',
      'dokumen apa saja untuk membuat surat rekomendasi proposal bantuan pesantren',
      'apakah pengajuan rekomendasi bantuan pondok pesantren wajib melampirkan izin operasional',
      'siapa yang menandatangani surat rekomendasi bantuan pondok pesantren',
      'berapa lama proses pembuatan surat rekomendasi proposal bantuan di pd pontren',
      'bagaimana cara mengurus rekomendasi pencairan dana bos pkpps wustha dan ulya',
      'syarat pengajuan surat rekomendasi pencairan bos pps di kemenag parepare',
      'alur pembuatan rekomendasi pencairan dana bos pondok pesantren salafiyah',
      'dokumen sptj dan spj untuk rekomendasi pencairan dana bos pkpps',
      'bagaimana prosedur mengambil surat rekomendasi bos pkpps untuk pencairan di bank',
      'berapa lama proses surat rekomendasi pencairan dana bos pkpps di pd pontren',
      'di mana mengajukan surat rekomendasi pencairan bos pkpps kemenag parepare'
    ],
    ARRAY[
      'Layanan penerbitan surat rekomendasi pada Seksi Pendidikan Diniyah dan Pondok Pesantren (PD Pontren) Kantor Kemenag Kota Parepare meliputi Rekomendasi Proposal Bantuan Lembaga dan Rekomendasi Pencairan Dana BOS PKPPS Tingkat Wustha dan Ulya:

1. Pembuatan Rekomendasi Proposal Pengajuan Bantuan (SOP Pembuatan Rekomendasi PD Pontren)
• Kelengkapan Dokumen: Surat permohonan, Rekomendasi lembaga, Proposal pengajuan bantuan, dan Izin Operasional lembaga.
• Alur Layanan:
  1. Proposal dan surat permohonan diterima melalui Staf TU Umum lalu diajukan ke Kepala Seksi PD Pontren untuk disposisi (20 menit/bahan dan 5 menit/bahan).
  2. Petugas menerima proposal yang telah didisposisi Kepala Seksi dan memeriksa kelengkapannya (20 menit/bahan).
  3. Jika berkas lengkap, petugas membuat draf Rekomendasi (20 menit/bahan) lalu mengajukannya kepada Kepala Seksi dan Kasubag TU untuk diparaf (30 menit/bahan).
  4. Pengambilan nomor surat ke Staf TU Umum (10 menit/bahan), dilanjutkan penandatanganan Rekomendasi oleh Kepala Kantor Kemenag (10 menit/bahan).
  5. Surat Rekomendasi diarsipkan dan disampaikan kepada lembaga pemohon (15 menit/bahan).

2. Pembuatan Rekomendasi Pencairan Dana BOS PKPPS Tingkat Wustha dan Ulya (SOP Nomor B-97/Kk.21.16/1/OT.01.3/10/2024)
• Kelengkapan Dokumen: Surat permohonan, SPTJ (Surat Pernyataan Tanggung Jawab), Surat Perjanjian Kerjasama, serta SPJ Dana BOS.
• Alur Layanan:
  1. Surat permohonan diterima melalui Staf TU Umum dan diajukan kepada Kepala Seksi PD Pontren untuk disposisi (20 menit/bahan dan 5 menit/bahan).
  2. Petugas memeriksa kelengkapan SPTJ dan SPJ Dana BOS (20 menit/bahan).
  3. Petugas membuat draf Rekomendasi pencairan (20 menit/bahan) lalu mengajukannya ke Kepala Seksi dan Kasubag TU untuk diparaf (30 menit/bahan).
  4. Rekomendasi ditandatangani oleh Kepala Kantor Kemenag (10 menit/bahan).
  5. Petugas melakukan pengarsipan dan menyampaikan surat Rekomendasi kepada Pimpinan PPS untuk proses pencairan dana BOS di Bank (30 menit/bahan).

Catatan: Penerbitan surat rekomendasi bergantung pada kelengkapan dokumen persyaratan yang diverifikasi oleh Seksi PD Pontren. Untuk format surat atau jadwal pengajuan, silakan konfirmasi langsung ke Seksi PD Pontren / PTSP Kemenag Kota Parepare.',
      'Pengurusan surat rekomendasi di Seksi PD Pontren Kantor Kemenag Kota Parepare mencakup dua layanan:
• Rekomendasi Proposal Bantuan: Ajukan surat permohonan melalui TU Umum dengan melampirkan rekomendasi lembaga, proposal, dan Izin Operasional. Berkas didisposisi Kepala Seksi, diperiksa kelengkapannya, dibuatkan draf rekomendasi, diparaf Kasi & Kasubag TU, diberi nomor surat, lalu ditandatangani Kepala Kantor Kemenag sebelum diserahkan ke pemohon.
• Rekomendasi Pencairan Dana BOS PKPPS (Wustha & Ulya) (SOP B-97/2024): Ajukan surat permohonan melalui TU Umum dengan melampirkan SPTJ, Surat Perjanjian Kerjasama, dan SPJ Dana BOS. Setelah diperiksa kelengkapannya, draf rekomendasi diparaf Kasi & Kasubag TU, ditandatangani Kepala Kantor Kemenag, lalu diserahkan kepada Pimpinan PPS untuk pencairan dana BOS di Bank.
Rincian teknis terbaru dapat dikonfirmasi langsung ke Seksi PD Pontren / PTSP Kemenag Kota Parepare.'
    ]),
  ('PD Pontren',
    ARRAY[
      'bagaimana alur pelaksanaan ujian madrasah diniyah takmiliyah mdt di kemenag parepare',
      'cara mengajukan permohonan pelaksanaan ujian mdt ke seksi pd pontren',
      'syarat dan kelengkapan data peserta ujian madrasah diniyah takmiliyah',
      'berapa lama pelaksanaan ujian mdt di kemenag kota parepare',
      'bagaimana prosedur pendataan peserta ujian mdt oleh kepala mdt',
      'berapa hari tahap persiapan dan pelaksanaan ujian madrasah diniyah takmiliyah',
      'bagaimana alur distribusi nomor ijazah madrasah diniyah takmiliyah mdt',
      'berapa lama proses penulisan ijazah setelah ujian mdt selesai',
      'kapan pendistribusian nomor ijazah dan nomor peserta ujian mdt dilakukan',
      'siapa yang mengurus penerbitan dan distribusi nomor ijazah mdt di kemenag parepare',
      'prosedur pengambilan nomor peserta dan nomor ijazah ujian mdt',
      'di mana kepala mdt berkoordinasi untuk jadwal ujian dan ijazah mdt'
    ],
    ARRAY[
      'Layanan Pelaksanaan Ujian dan Distribusi Nomor Ijazah Madrasah Diniyah Takmiliyah (MDT) pada Seksi Pendidikan Diniyah dan Pondok Pesantren (PD Pontren) Kantor Kemenag Kota Parepare (SOP Nomor B-104/Kk.21.16/1/OT.01.3/10/2024) meliputi tahapan berikut:

• Kelengkapan Utama: Surat permohonan, persyaratan, serta Data Peserta Ujian MDT.
• Alur Layanan:
  1. Pengajuan Permohonan: Surat permohonan beserta persyaratan dan Data Peserta Ujian diterima melalui Staf TU Umum, lalu diajukan ke Kepala Seksi PD Pontren untuk disposisi (90 menit/bahan).
  2. Penetapan Panitia & Koordinasi Peserta: Seksi PD Pontren memproses penetapan SK Panitia Ujian hingga ditandatangani Kepala Kantor Kemenag, kemudian menghubungi seluruh Kepala MDT untuk memastikan jumlah peserta yang mengikuti ujian (1 hari).
  3. Persiapan Ujian: Penyiapan kelengkapan pelaksanaan ujian meliputi tempat ujian, kartu ujian, dan perangkat ujian lainnya (3 hari).
  4. Pelaksanaan Ujian MDT: Ujian dilaksanakan selama 3 hari.
  5. Penyelesaian & Penulisan Ijazah: Tahap penyelesaian pascaujian meliputi pengolahan nilai hingga penulisan ijazah (7 hari).
  6. Distribusi Nomor Ijazah & Nomor Peserta: Pendistribusian nomor ijazah dan nomor peserta ujian dilaksanakan selama 4 hari.

Catatan: Untuk jadwal resmi pelaksanaan ujian MDT tahun berjalan serta format pengumpulan Data Peserta Ujian, Kepala MDT atau pengelola lembaga dapat berkoordinasi langsung dengan Seksi PD Pontren / PTSP Kantor Kemenag Kota Parepare.',
      'Pengurusan Ujian dan Nomor Ijazah Madrasah Diniyah Takmiliyah (MDT) di Seksi PD Pontren Kantor Kemenag Kota Parepare (SOP B-104/2024) dimulai dengan pengajuan surat permohonan, persyaratan, dan Data Peserta Ujian melalui Staf TU Umum untuk didisposisi Kepala Seksi PD Pontren. Setelah penetapan panitia ujian, petugas menghubungi seluruh Kepala MDT untuk pendataan peserta (1 hari), dilanjutkan persiapan kelengkapan ujian (3 hari), pelaksanaan ujian MDT (3 hari), penyelesaian nilai dan penulisan ijazah (7 hari), serta pendistribusian nomor ijazah dan nomor peserta (4 hari). Konfirmasi jadwal ujian MDT tahun berjalan dapat dilakukan langsung ke Seksi PD Pontren / PTSP Kemenag Kota Parepare.'
    ]),
  ('Bimas Islam',
    ARRAY[
      'bagaimana cara mengurus surat keterangan terdaftar masjid di kemenag parepare',
      'syarat dan alur pembuatan skt masjid di seksi bimas islam',
      'berapa lama proses penerbitan skt masjid di kemenag kota parepare',
      'prosedur mendaftarkan masjid agar tercatat di aplikasi simas kemenag',
      'dokumen permohonan surat keterangan terdaftar masjid kemenag parepare',
      'siapa yang menandatangani surat keterangan terdaftar masjid',
      'di mana mengurus skt masjid resmi di kota parepare',
      'bagaimana cara mengurus surat keterangan terdaftar majelis taklim di kemenag parepare',
      'syarat dan alur pembuatan skt majelis taklim di seksi bimas islam',
      'berapa lama proses penerbitan skt majelis taklim kemenag parepare',
      'prosedur pendaftaran majelis taklim agar resmi terdaftar di kemenag',
      'apakah pengurusan skt majelis taklim terkait dengan kua kecamatan dan kelurahan',
      'siapa yang menandatangani surat keterangan terdaftar majelis taklim',
      'di mana mengajukan surat permohonan skt majelis taklim parepare'
    ],
    ARRAY[
      'Layanan penerbitan Surat Keterangan Terdaftar (SKT) Masjid (SOP Nomor B-47/Kk.21.16/1/OT.01.3/10/2024) dan Surat Keterangan Terdaftar (SKT) Majelis Taklim (SOP Nomor B-46/Kk.21.16/1/OT.01.3/10/2024) pada Seksi Bimbingan Masyarakat (Bimas) Islam Kantor Kemenag Kota Parepare memiliki alur dan mutu waktu layanan yang sama:

• Kelengkapan Utama: Surat Permohonan dan Kelengkapan Dokumen (rincian daftar lampiran dokumen dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare).
• Keterkaitan Layanan:
  - SKT Masjid: Terkait dengan SOP Surat Masuk, Forum Kerukunan Umat Beragama (FKUB), dan pengelolaan data pada Aplikasi SIMAS.
  - SKT Majelis Taklim: Terkait dengan SOP Surat Masuk, Kantor KUA Kecamatan, Kantor Kelurahan, dan pengelolaan data pada Aplikasi SIMAS.
• Alur & Mutu Waktu Layanan (Total 40 Menit):
  1. Penerimaan & Cek Berkas (5 menit): Staf menerima surat permohonan, memeriksa kelengkapan berkas (checklist), lalu menyerahkannya kepada Penyusun.
  2. Verifikasi Berkas (10 menit): Penyusun memeriksa dan memverifikasi kelengkapan berkas, kemudian menyerahkannya kepada Kepala Seksi Bimas Islam.
  3. Persetujuan Berkas (5 menit): Kepala Seksi Bimas Islam memeriksa hasil verifikasi berkas dan memberi paraf persetujuan (acc).
  4. Pembuatan Konsep SKT (5 menit): Penyusun membuat konsep Surat Keterangan Terdaftar (Masjid atau Majelis Taklim).
  5. Paraf Persetujuan SKT (5 menit): Kepala Seksi Bimas Islam membubuhkan paraf persetujuan pada konsep SKT.
  6. Penandatanganan (5 menit): Kepala Kantor Kemenag Kota Parepare menandatangani Surat Keterangan Terdaftar.
  7. Pengesahan Akhir (5 menit): Staf membubuhkan stempel/cap dinas hingga terbitnya SKT Masjid atau SKT Majelis Taklim.

Catatan: Pengurusan SKT ini penting agar administrasi masjid maupun majelis taklim tercatat resmi di Kementerian Agama Kota Parepare. Untuk informasi daftar berkas lampiran terbaru, silakan menghubungi Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare.',
      'Pengurusan Surat Keterangan Terdaftar (SKT) Masjid (SOP B-47/2024) dan SKT Majelis Taklim (SOP B-46/2024) di Seksi Bimas Islam Kantor Kemenag Kota Parepare dilakukan dengan mengajukan Surat Permohonan beserta kelengkapan dokumen. Berkas diperiksa Staf (5 menit), diverifikasi Penyusun (10 menit), diparaf Kepala Seksi Bimas Islam (5 menit), dibuatkan konsep SKT (5 menit), diparaf persetujuan Kepala Seksi (5 menit), ditandatangani Kepala Kantor Kemenag (5 menit), dan distempel dinas (5 menit) dengan total mutu waktu 40 menit. SKT Masjid terkait dengan FKUB dan Aplikasi SIMAS, sedangkan SKT Majelis Taklim terkait dengan Kantor KUA Kecamatan dan Kantor Kelurahan. Rincian lampiran dokumen dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kemenag Kota Parepare.'
    ]),
  ('Bimas Islam',
    ARRAY[
      'bagaimana cara mengajukan permohonan permintaan rohaniwan di kemenag parepare',
      'syarat permintaan petugas rohaniwan untuk pelantikan dan pengambilan sumpah',
      'alur permohonan rohaniwan pengambilan sumpah janji pns di seksi bimas islam',
      'berapa lama proses penerbitan surat tugas rohaniwan di kemenag kota parepare',
      'prosedur pengajuan surat permohonan rohaniwan untuk acara pelantikan jabatan',
      'dokumen apa yang dibutuhkan untuk meminta rohaniwan dari kemenag parepare',
      'siapa yang menandatangani surat tugas rohaniwan kemenag kota parepare',
      'apakah kemenag parepare melayani permintaan rohaniwan pengambilan sumpah pegawai',
      'cara minta petugas rohaniwan islam untuk sumpah pelantikan instansi',
      'perlengkapan apa yang dibawa petugas rohaniwan saat pengambilan sumpah',
      'di mana mengajukan surat permohonan permintaan rohaniwan di parepare',
      'seksi mana yang mengurus permintaan rohaniwan di kantor kemenag parepare'
    ],
    ARRAY[
      'Layanan Permohonan Permintaan Rohaniwan pada Seksi Bimbingan Masyarakat (Bimas) Islam Kantor Kemenag Kota Parepare (SOP Nomor B-45/Kk.21.16/1/OT.01.3/10/2024) mengacu pada PP RI Nomor 21 Tahun 1975 tentang Sumpah/Janji Pegawai Negeri Sipil serta terkait dengan SOP Surat Masuk dan SOP Pengambilan Sumpah Pelantikan:

• Kelengkapan Utama: Surat Permohonan permintaan rohaniwan (rincian informasi acara atau kelengkapan dokumen tambahan dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare).
• Alur & Mutu Waktu Layanan (Total 30 Menit):
  1. Penerimaan & Cek Berkas (5 menit): Staf menerima Surat Permohonan, memeriksa kelengkapan dokumen (checklist), dan menyerahkannya kepada Kepala Seksi Bimas Islam.
  2. Penunjukan Rohaniwan (5 menit): Kepala Seksi Bimas Islam menunjuk nama petugas yang akan ditugaskan sebagai Rohaniwan (konsep Surat Tugas Rohaniwan).
  3. Pembuatan Surat Tugas (5 menit): Penyusun menyusun Surat Tugas untuk Rohaniwan.
  4. Paraf Persetujuan (5 menit): Kepala Seksi Bimas Islam membubuhkan paraf persetujuan (acc) pada Surat Tugas Rohaniwan.
  5. Penandatanganan (5 menit): Kepala Kantor Kemenag Kota Parepare menandatangani Surat Tugas Rohaniwan.
  6. Pengesahan Akhir (5 menit): Staf membubuhkan stempel/cap dinas hingga terbitnya Surat Tugas Rohaniwan.
• Perlengkapan Tugas Rohaniwan: Dalam pelaksanaannya, petugas rohaniwan dilengkapi dengan Surat Tugas, Kitab Suci, dan Jubah.

Catatan: Untuk koordinasi jadwal kehadiran petugas rohaniwan pada acara pelantikan atau pengambilan sumpah, instansi pemohon dapat menghubungi langsung Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare.',
      'Pengurusan Permohonan Permintaan Rohaniwan (untuk pengambilan sumpah/janji PNS atau pelantikan) di Seksi Bimas Islam Kantor Kemenag Kota Parepare (SOP B-45/2024) dilakukan dengan menyerahkan Surat Permohonan. Staf memeriksa berkas (5 menit), Kepala Seksi Bimas Islam menunjuk nama petugas rohaniwan (5 menit), Penyusun membuat Surat Tugas (5 menit), diparaf Kepala Seksi Bimas Islam (5 menit), ditandatangani Kepala Kantor Kemenag (5 menit), dan distempel dinas (5 menit) dengan total mutu waktu penerbitan Surat Tugas 30 menit. Petugas rohaniwan bertugas dilengkapi Surat Tugas, Kitab Suci, dan Jubah. Koordinasi jadwal acara dapat dilakukan langsung ke Seksi Bimas Islam / PTSP Kemenag Kota Parepare.'
    ]),
  ('Bimas Islam',
    ARRAY[
      'bagaimana cara mengurus surat rekomendasi bantuan lembaga keagamaan di kemenag parepare',
      'syarat dan alur pembuatan rekomendasi bantuan lembaga keagamaan di seksi bimas islam',
      'berapa lama proses penerbitan surat rekomendasi bantuan lembaga keagamaan',
      'prosedur mengajukan surat rekomendasi bantuan masjid di seksi bimas islam kemenag parepare',
      'dokumen permohonan surat rekomendasi bantuan lembaga keagamaan parepare',
      'siapa yang menandatangani surat rekomendasi bantuan lembaga keagamaan kemenag parepare',
      'keterkaitan aplikasi simas dan fkub dalam rekomendasi bantuan lembaga keagamaan',
      'bagaimana alur verifikasi berkas rekomendasi bantuan lembaga keagamaan di kemenag',
      'apakah pengajuan rekomendasi bantuan rumah ibadah atau lembaga keagamaan diurus di bimas islam',
      'berapa menit waktu layanan pembuatan surat rekomendasi bantuan lembaga keagamaan',
      'di mana mengurus surat rekomendasi bantuan untuk masjid atau majelis taklim di parepare',
      'langkah pengurusan administrasi rekomendasi bantuan lembaga keagamaan kemenag parepare',
      'minta surat rekomendasi bantuan dana hibah masjid atau majelis taklim'
    ],
    ARRAY[
      'Layanan penerbitan Surat Rekomendasi Bantuan Lembaga Keagamaan pada Seksi Bimbingan Masyarakat (Bimas) Islam Kantor Kemenag Kota Parepare (SOP Nomor B-50/Kk.21.16/1/OT.01.3/10/2024) terkait dengan SOP Surat Masuk, Forum Kerukunan Umat Beragama (FKUB), serta pengelolaan data pada Aplikasi SIMAS:

• Kelengkapan Utama: Surat Permohonan dan Kelengkapan Dokumen (rincian daftar dokumen lampiran yang dibutuhkan dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare).
• Alur & Mutu Waktu Layanan (Total 40 Menit):
  1. Penerimaan & Cek Berkas (5 menit): Staf menerima surat permohonan, memeriksa kelengkapan berkas (checklist), dan menyerahkannya kepada Penyusun.
  2. Verifikasi Berkas (10 menit): Penyusun memeriksa dan memverifikasi kelengkapan berkas, lalu menyerahkannya kepada Kepala Seksi Bimas Islam.
  3. Persetujuan Berkas (5 menit): Kepala Seksi Bimas Islam memeriksa hasil verifikasi berkas dan memberi paraf persetujuan (acc).
  4. Pembuatan Konsep Surat (5 menit): Penyusun membuat konsep Surat Rekomendasi Bantuan Lembaga Keagamaan.
  5. Paraf Persetujuan Surat (5 menit): Kepala Seksi Bimas Islam membubuhkan paraf persetujuan pada konsep Surat Rekomendasi.
  6. Penandatanganan (5 menit): Kepala Kantor Kemenag Kota Parepare menandatangani Surat Rekomendasi Bantuan Lembaga Keagamaan.
  7. Pengesahan Akhir (5 menit): Staf membubuhkan stempel/cap dinas hingga terbitnya Surat Rekomendasi Bantuan Lembaga Keagamaan.

Catatan: Layanan ini merupakan penerbitan surat rekomendasi administratif berdasarkan kelengkapan berkas yang diverifikasi Seksi Bimas Islam, bukan penetapan atau jaminan pencairan bantuan. Untuk rekomendasi bantuan khusus Pondok Pesantren atau BOS PKPPS, pengajuan dilakukan melalui Seksi PD Pontren. Informasi rincian berkas lampiran terbaru dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kantor Kemenag Kota Parepare.',
      'Pengurusan Surat Rekomendasi Bantuan Lembaga Keagamaan di Seksi Bimas Islam Kantor Kemenag Kota Parepare (SOP B-50/2024) dilakukan dengan menyerahkan Surat Permohonan beserta kelengkapan dokumen. Berkas diperiksa Staf (5 menit), diverifikasi Penyusun (10 menit), diparaf Kepala Seksi Bimas Islam (5 menit), dibuatkan konsep surat rekomendasi (5 menit), diparaf persetujuan Kepala Seksi (5 menit), ditandatangani Kepala Kantor Kemenag (5 menit), dan distempel dinas (5 menit) dengan total mutu waktu 40 menit. Layanan ini terkait dengan FKUB dan Aplikasi SIMAS. Penerbitan surat rekomendasi bergantung pada kelengkapan berkas (bukan jaminan pencairan dana bantuan); rincian dokumen lampiran dapat dikonfirmasi langsung ke Seksi Bimas Islam / PTSP Kemenag Kota Parepare.'
    ]),
  ('Zakat & Wakaf (Penzawa)',
    ARRAY[
      'bagaimana cara mengurus pengusulan persertifikatan tanah wakaf di kemenag parepare',
      'alur pengajuan sertifikat tanah wakaf dari kua ke kemenag parepare dan bpn',
      'berapa lama proses pengusulan persertifikatan tanah wakaf di seksi penzawa',
      'prosedur pembuatan surat pengusulan sertifikat tanah wakaf kemenag kota parepare',
      'siapa yang mengurus pengusulan sertifikasi tanah wakaf di kantor kemenag parepare',
      'apakah pengusulan persertifikatan tanah wakaf ke kemenag harus melalui kua',
      'bagaimana tahapan pengiriman surat usulan sertifikat tanah wakaf ke bpn',
      'berapa hari waktu penyusunan surat pengusulan persertifikatan tanah wakaf',
      'di mana konsultasi mengenai pendaftaran dan persertifikatan tanah wakaf di parepare',
      'dasar hukum pengusulan pendaftaran dan persertifikatan tanah wakaf di kemenag',
      'dokumen pengusulan tanah wakaf dari kua ke penyelenggara zakat dan wakaf',
      'prosedur layanan penzawa untuk pengusulan sertifikat tanah wakaf ke bpn'
    ],
    ARRAY[
      'Layanan Pengusulan Persertifikatan Tanah Wakaf pada Penyelenggara Zakat dan Wakaf (Penzawa) Kantor Kemenag Kota Parepare (SOP Nomor B-31/Kk.21.16/4/PP.00/10/2024) terkait dengan SOP Pelayanan Konsultasi Tanah Wakaf serta memproses berkas pengusulan yang berasal dari Kantor Urusan Agama (KUA) untuk diteruskan ke BPN:

• Kelengkapan Utama: Berkas Pengusulan Persertifikatan Tanah Wakaf dari KUA dan Form Pengusulan Tanah Wakaf (rincian dokumen awal yang harus disiapkan sebelum pengusulan melalui KUA dapat dikonsultasikan langsung ke KUA Kecamatan setempat atau Penyelenggara Zakat dan Wakaf / PTSP Kantor Kemenag Kota Parepare).
• Alur & Mutu Waktu Layanan (9 Tahapan):
  1. Penerimaan & Pemeriksaan Berkas dari KUA (1 jam 30 menit): Pelaksana menerima berkas pengusulan persertifikatan tanah wakaf dari KUA (1 jam), memeriksa kelengkapan berkas (15 menit), dan menyusun daftar pengusulan data tanah wakaf yang diusulkan sertifikatnya (15 menit).
  2. Penyusunan Surat Pengusulan (3 hari): Pelaksana membuat dan mengetik Surat Pengusulan Persertifikatan Tanah Wakaf.
  3. Pencetakan & Penelitian Surat (2 jam): Pelaksana mencetak (print out) Surat Pengusulan yang telah diketik (1 jam), kemudian dilakukan penelitian terhadap surat yang telah dicetak (1 jam).
  4. Pengesahan & Pengiriman ke BPN (40 menit): Pejabat terkait membubuhkan paraf pada Surat Pengusulan Tanah Wakaf (15 menit), dilanjutkan penandatanganan Surat Pengusulan oleh pejabat (15 menit), serta pembubuhan stempel/cap dinas hingga Surat Pengusulan dikirim ke BPN (10 menit).

Catatan: SOP ini mengatur tahapan pengusulan persertifikatan tanah wakaf di Kantor Kemenag Kota Parepare hingga pengiriman surat ke BPN, sedangkan penerbitan sertifikat tanah merupakan kewenangan BPN. Untuk konsultasi persyaratan awal pendaftaran tanah wakaf, silakan menghubungi KUA Kecamatan setempat atau Penyelenggara Zakat dan Wakaf / PTSP Kantor Kemenag Kota Parepare.',
      'Pengurusan Pengusulan Persertifikatan Tanah Wakaf di Penyelenggara Zakat dan Wakaf (Penzawa) Kantor Kemenag Kota Parepare (SOP B-31/2024) memproses berkas pengusulan yang dikirim dari KUA. Alurnya terdiri dari penerimaan, pemeriksaan, dan penyusunan daftar usulan tanah wakaf (1 jam 30 menit), penyusunan Surat Pengusulan Persertifikatan Tanah Wakaf (3 hari), pencetakan dan penelitian surat (2 jam), serta pemarafan, penandatanganan pejabat, dan stempel dinas hingga surat dikirim ke BPN (40 menit). Untuk rincian kelengkapan berkas awal maupun konsultasi tanah wakaf, pemohon dapat berkoordinasi terlebih dahulu dengan KUA Kecamatan setempat atau Penyelenggara Zakat dan Wakaf / PTSP Kemenag Kota Parepare.'
    ]),
  ('Pendidikan Agama Islam (PAI)',
    ARRAY[
      'bagaimana cara membuat akun siaga guru pai di kemenag parepare',
      'syarat pembuatan akun siaga guru pai di seksi pai kemenag kota parepare',
      'dokumen apa saja yang dibutuhkan untuk daftar akun siaga guru pai',
      'berapa lama proses pembuatan akun siaga di seksi pai kemenag parepare',
      'alur pengajuan akun siaga baru bagi guru pendidikan agama islam',
      'bagaimana cara mendapatkan user dan password akun siaga dari kemenag',
      'apakah pembuatan akun siaga memerlukan fotokopi sk dan kartu keluarga',
      'di mana guru pai mendaftar akun siaga di kota parepare',
      'mengapa guru pai wajib terdata di aplikasi siaga kementerian agama',
      'prosedur pendaftaran guru pai sekolah umum pada aplikasi siaga kemenag parepare',
      'siapa yang menginput data pembuatan akun siaga di seksi pai kemenag',
      'bagaimana jika berkas pengajuan akun siaga guru pai belum lengkap'
    ],
    ARRAY[
      'Layanan Pembuatan Akun SIAGA bagi Guru Pendidikan Agama Islam (PAI) pada Seksi Pendidikan Agama Islam (PAI) Kantor Kemenag Kota Parepare (SOP Pembuatan Akun SIAGA Tahun 2024; mengacu UU No. 20/2003, PMA No. 16/2010, dan Juknis Aplikasi SIAGA Tahun 2019) terkait dengan Dinas Pendidikan dan Kebudayaan Kota Parepare serta meliputi tahapan berikut:

• Persyaratan Berkas:
  - Formulir Data Guru
  - Fotokopi SK (Surat Keputusan) Guru
  - Fotokopi Kartu Keluarga (KK)
  - Alamat Email aktif (untuk penerimaan User dan Password Akun SIAGA)
• Alur & Mutu Waktu Layanan (Total 22 Menit):
  1. Penyerahan Data (1 menit): Guru PAI menyerahkan data kelengkapan pengisian pada aplikasi SIAGA (Formulir Data Guru, Fotokopi SK, dan Fotokopi KK).
  2. Pemeriksaan Berkas (5 menit): Petugas (JFU) memeriksa kelengkapan data Guru PAI. Jika lengkap akan langsung diinput; jika belum lengkap maka berkas dikembalikan untuk dilengkapi.
  3. Penginputan Data (15 menit): Petugas (JFU) menginput data Guru PAI yang sudah lengkap ke dalam Aplikasi SIAGA (dengan catatan jaringan internet mendukung).
  4. Penyerahan Akun SIAGA (1 menit): Petugas (JFU) memberikan User dan Password Akun SIAGA kepada Guru PAI yang bersangkutan melalui Email.

Catatan: Guru PAI perlu terdaftar pada Kementerian Agama RI melalui Aplikasi SIAGA karena apabila tidak terdata, Guru PAI tidak dapat menerima bantuan apa pun dari Kementerian Agama. Untuk memperoleh formulir data guru atau informasi teknis terbaru, silakan menghubungi Seksi PAI / PTSP Kantor Kemenag Kota Parepare.',
      'Pembuatan Akun SIAGA bagi Guru PAI di Seksi PAI Kantor Kemenag Kota Parepare (SOP Pembuatan Akun SIAGA 2024) membutuhkan kelengkapan Formulir Data Guru, Fotokopi SK, Fotokopi KK, serta Email aktif. Alurnya terdiri dari penyerahan berkas oleh Guru PAI (1 menit), pemeriksaan kelengkapan oleh petugas/JFU (5 menit — dikembalikan jika belum lengkap), penginputan data ke Aplikasi SIAGA (15 menit, jika jaringan mendukung), dan pengiriman User serta Password Akun SIAGA melalui email (1 menit) dengan total mutu waktu 22 menit. Pendataan di SIAGA penting agar Guru PAI tercatat resmi di Kementerian Agama RI dan dapat mengakses program bantuan Kemenag.'
    ]),
  ('Pendidikan Agama Islam (PAI)',
    ARRAY[
      'bagaimana cara pemutakhiran data emis pai di kemenag parepare',
      'alur update data emis guru pai dan pengawas pai di seksi pai',
      'berapa lama proses verval dan upload data emis pai di kemenag kota parepare',
      'syarat dan kelengkapan form pendataan pemutakhiran data emis pai',
      'prosedur verifikasi dan validasi database emis pai kemenag parepare',
      'mengapa guru pai dan pengawas pai wajib melakukan pemutakhiran data emis',
      'apa akibatnya jika guru pai tidak melakukan update data emis kemenag',
      'di mana menyerahkan form pendataan pemutakhiran data emis pai di parepare',
      'bagaimana tahapan verifikasi backup dan upload online data emis pai',
      'siapa saja yang wajib mengikuti pemutakhiran data emis di seksi pai',
      'berapa menit waktu pengolahan per data pada layanan pemutakhiran emis pai',
      'prosedur rekapitulasi dan laporan updating data emis guru pai kemenag parepare'
    ],
    ARRAY[
      'Layanan Pemutakhiran Data EMIS PAI bagi Guru PAI dan Pengawas PAI pada Seksi Pendidikan Agama Islam (PAI) Kantor Kemenag Kota Parepare (SOP Nomor B-83/Kk.21.16/4/PP.00/10/2024; terkait Surat Ditjen Pendidikan Islam Nomor 336/Set.I/HM.00//07/2024) meliputi tahapan berikut:

• Kelengkapan Utama: Form Pendataan EMIS PAI yang telah diisi oleh Guru PAI atau Pengawas PAI (rincian format form terbaru dan jadwal periode pemutakhiran dapat dikonfirmasi langsung ke Seksi PAI / PTSP Kantor Kemenag Kota Parepare).
• Alur & Mutu Waktu Layanan:
  1. Penerimaan Data (2 menit/data): Petugas (JFU) menerima data dari Guru PAI atau Pengawas PAI yang telah mengisi form pendataan EMIS PAI hingga data terinput.
  2. Kajian & Telaah Kelengkapan (10 menit/data): Petugas mengkaji dan menelaah kelengkapan data hasil pengolahan melalui form pendataan EMIS PAI.
  3. Verifikasi & Backup Data (30 menit/data): Petugas melakukan verifikasi data serta pencadangan (backup) melalui aplikasi desktop.
  4. Verval & Upload Online (15 menit/data): Petugas melakukan verifikasi dan validasi (verval) data dengan Database EMIS PAI, dilanjutkan pengunggahan (upload) data secara online (total proses per data: 57 menit/data).
  5. Laporan & Rekapitulasi (3 jam): Petugas menyusun laporan hasil updating data (1 jam) serta melakukan rekapitulasi Data Guru PAI (2 jam).

Catatan: Guru PAI dan Pengawas PAI wajib melakukan pemutakhiran data EMIS karena apabila tidak melakukan pemutakhiran data EMIS, keberadaannya tidak akan diakui oleh Kementerian Agama RI. Untuk memperoleh format form pendataan EMIS PAI atau informasi jadwal pemutakhiran berjalan, silakan menghubungi Seksi PAI / PTSP Kantor Kemenag Kota Parepare.',
      'Pemutakhiran Data EMIS PAI bagi Guru PAI dan Pengawas PAI di Seksi PAI Kantor Kemenag Kota Parepare (SOP B-83/2024) diawali dengan pengisian dan penyerahan Form Pendataan EMIS PAI. Petugas (JFU) memproses setiap data selama 57 menit/data, meliputi penerimaan data (2 menit), telaah kelengkapan (10 menit), verifikasi dan backup di aplikasi desktop (30 menit), serta verifikasi-validasi (verval) dan upload online ke Database EMIS PAI (15 menit), lalu dilanjutkan penyusunan laporan updating (1 jam) dan rekapitulasi data (2 jam). Pemutakhiran EMIS wajib dilakukan agar keberadaan Guru PAI dan Pengawas PAI diakui oleh Kementerian Agama RI.'
    ]),
  ('Pendidikan Agama Islam (PAI)',
    ARRAY[
      'bagaimana alur sertifikasi guru pai di kemenag parepare',
      'prosedur verval data sertifikasi guru pai melalui aplikasi siaga',
      'siapa saja yang dilayani dalam program sertifikasi guru pai seksi pai',
      'apakah guru pai non pns di sekolah umum bisa mengikuti sertifikasi di kemenag parepare',
      'berapa lama proses verifikasi dan pengiriman data sertifikasi guru pai ke kemenag ri',
      'bagaimana tahapan update siaga untuk sertifikasi guru pendidikan agama islam',
      'di mana guru pai tk sd smp sma smk mengurus verval sertifikasi di parepare',
      'siapa yang menerbitkan sk penetapan peserta sertifikasi guru pai',
      'bagaimana distribusi sk penetapan peserta sertifikasi guru pai di kemenag parepare',
      'dasar hukum pelaksanaan sertifikasi guru pai dalam jabatan di seksi pai',
      'apakah pendaftaran dan verval sertifikasi guru pai menggunakan aplikasi siaga',
      'langkah fasilitasi sertifikasi guru pai dari sosialisasi hingga distribusi sk'
    ],
    ARRAY[
      'Layanan fasilitasi Sertifikasi Guru PAI pada Seksi Pendidikan Agama Islam (PAI) Kantor Kemenag Kota Parepare (SOP Nomor B-90/Kk.21.16/4/PP.00/10/2024) melayani pendataan dan verifikasi bagi Guru PAI PNS dan Non-PNS pada sekolah umum (TK/SD/SMP/SMA/SMK) di lingkup Kementerian Pendidikan dan Kebudayaan melalui aplikasi online SIAGA:

• Alur & Mutu Waktu Layanan (7 Tahapan — Total 8 Hari 1 Jam):
  1. Sosialisasi Program (1 hari): Seksi PAI menyosialisasikan pedoman dan program Sertifikasi Guru PAI menggunakan aplikasi online SIAGA ke Sekolah/Guru PAI.
  2. Penyampaian Tahapan Update SIAGA (1 hari): Petugas menyampaikan tahapan pembaruan (update) data pada aplikasi SIAGA kepada Sekolah/Guru PAI.
  3. Penerimaan Verval Isian SIAGA (1 hari): Petugas menerima hasil isian verifikasi dan validasi (verval) SIAGA dari Sekolah/Guru PAI.
  4. Verifikasi Data Verval (1 hari): Petugas memverifikasi data verval yang diterima dari Sekolah/Guru PAI.
  5. Rekap & Pengiriman ke Kemenag RI (1 jam): Petugas merekap, menyusun, dan menyerahkan hasil verifikasi data ke Kementerian Agama RI.
  6. Distribusi SK Penetapan Peserta (1 hari): Setelah ditetapkan, Seksi PAI menerima, mendistribusikan, dan mengarsipkan SK Penetapan Peserta Sertifikasi.
  7. Monitoring, Evaluasi & Laporan (3 hari): Seksi PAI melaksanakan monitoring, evaluasi, serta menyusun laporan pelaksanaan kegiatan.

Catatan: Seksi PAI Kantor Kemenag Kota Parepare memfasilitasi sosialisasi, verifikasi data melalui SIAGA, pengiriman rekap ke pusat, dan distribusi SK, sedangkan penetapan peserta sertifikasi dilakukan oleh Kementerian Agama RI. Untuk informasi jadwal pendaftaran, persyaratan peserta tahun berjalan, atau tindak lanjut berkas, silakan menghubungi Seksi PAI / PTSP Kantor Kemenag Kota Parepare. Khusus pengajuan ampra tunjangan profesi guru (TPG) madrasah, layanan dilakukan melalui Seksi Pendidikan Madrasah (Penmad).',
      'Fasilitasi Sertifikasi Guru PAI (PNS dan Non-PNS pada TK/SD/SMP/SMA/SMK) di Seksi PAI Kantor Kemenag Kota Parepare (SOP B-90/2024) dilakukan melalui aplikasi online SIAGA. Alurnya terdiri dari sosialisasi program (1 hari), penyampaian tahapan update SIAGA (1 hari), penerimaan hasil isian verval SIAGA (1 hari), verifikasi data verval (1 hari), rekap dan penyerahan hasil verifikasi ke Kemenag RI (1 jam), penerimaan serta distribusi SK Penetapan Peserta Sertifikasi (1 hari), hingga monitoring, evaluasi, dan pelaporan (3 hari) dengan total mutu waktu 8 hari 1 jam. Penetapan peserta sertifikasi berasal dari Kemenag RI; untuk jadwal serta syarat peserta tahun berjalan, silakan menghubungi Seksi PAI / PTSP Kemenag Kota Parepare.'
    ]);
commit;
