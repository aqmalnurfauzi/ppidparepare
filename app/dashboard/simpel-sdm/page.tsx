'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Edit,
  ExternalLink,
  FileSpreadsheet,
  Link2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { motion } from 'motion/react';
import { getSimpelSdmLayanan, updateSimpelSdmLayanan } from '@/lib/actions';
import {
  SASARAN_LAYANAN_OPTIONS,
  cloneDefaultSimpelSdmLayanan,
  isValidHttpUrl,
  type KelompokLayananSimpelSdm,
  type LayananSimpelSdm,
  type SasaranLayanan,
} from '@/lib/simpel-sdm';
import { TableSkeleton } from '@/components/ui/table-skeleton';

interface ServiceFormState {
  kelompokHuruf: string;
  originalKelompokHuruf: string;
  originalKodeLayanan: string;
  kodeLayanan: string;
  nama: string;
  sasaran: SasaranLayanan;
  deskripsi: string;
  labelPanduan: string;
  urlPanduan: string;
  hasFormulir: boolean;
  labelFormulir: string;
  urlFormulir: string;
}

const EMPTY_FORM: ServiceFormState = {
  kelompokHuruf: 'A',
  originalKelompokHuruf: 'A',
  originalKodeLayanan: '',
  kodeLayanan: '',
  nama: '',
  sasaran: 'PNS',
  deskripsi: '',
  labelPanduan: 'SOP & Dokumen Syarat (PDF)',
  urlPanduan: '',
  hasFormulir: true,
  labelFormulir: 'Formulir Pengajuan',
  urlFormulir: '',
};

const isClosedFormUrl = (url?: string) => !!url && url.includes('closedform');

export default function DashboardSimpelSdmPage() {
  const [catalog, setCatalog] = useState<KelompokLayananSimpelSdm[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [kelompokFilter, setKelompokFilter] = useState<string>('ALL');

  // Feedback & Modal state
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('edit');
  const [showDetailFields, setShowDetailFields] = useState(false);
  const [formState, setFormState] = useState<ServiceFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Inline confirmation states (zero browser alert/confirm)
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<{
    kelompokHuruf: string;
    item: LayananSimpelSdm;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    let isMounted = true;
    async function init() {
      const data = await getSimpelSdmLayanan();
      if (isMounted) {
        setCatalog(data);
        setLoading(false);
      }
    }
    init();
    return () => {
      isMounted = false;
    };
  }, []);

  const stats = useMemo(() => {
    let totalLayanan = 0;
    let totalPanduan = 0;
    let totalPengajuan = 0;
    let belumAdaPanduan = 0;
    catalog.forEach((group) => {
      totalLayanan += group.layanan.length;
      group.layanan.forEach((item) => {
        if (item.urlPanduan && isValidHttpUrl(item.urlPanduan)) {
          totalPanduan++;
        } else {
          belumAdaPanduan++;
        }
        if (item.urlFormulir && isValidHttpUrl(item.urlFormulir)) {
          totalPengajuan++;
        }
      });
    });
    return {
      totalKelompok: catalog.length,
      totalLayanan,
      totalPanduan,
      totalPengajuan,
      belumAdaPanduan,
    };
  }, [catalog]);

  const filteredCatalog = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return catalog
      .filter((group) => kelompokFilter === 'ALL' || group.huruf === kelompokFilter)
      .map((group) => {
        if (!query) return group;
        const matchedServices = group.layanan.filter(
          (item) =>
            item.kodeLayanan.toLowerCase().includes(query) ||
            item.nama.toLowerCase().includes(query) ||
            item.deskripsi.toLowerCase().includes(query) ||
            item.labelPanduan.toLowerCase().includes(query) ||
            item.urlPanduan.toLowerCase().includes(query) ||
            (item.labelFormulir || '').toLowerCase().includes(query) ||
            (item.urlFormulir || '').toLowerCase().includes(query)
        );
        return { ...group, layanan: matchedServices };
      })
      .filter((group) => group.layanan.length > 0 || !query);
  }, [catalog, searchQuery, kelompokFilter]);

  const generateNextCode = (huruf: string): string => {
    const group = catalog.find((g) => g.huruf === huruf);
    if (!group || group.layanan.length === 0) return `${huruf}.1`;
    const numbers = group.layanan
      .map((item) => {
        const parts = item.kodeLayanan.split('.');
        return parseInt(parts[1] || '0', 10);
      })
      .filter((n) => !Number.isNaN(n));
    const maxNum = numbers.length > 0 ? Math.max(...numbers) : group.layanan.length;
    return `${huruf}.${maxNum + 1}`;
  };

  const handleOpenEditModal = (kelompokHuruf: string, item: LayananSimpelSdm) => {
    setModalMode('edit');
    setShowDetailFields(false);
    setFormError(null);
    setFormState({
      kelompokHuruf,
      originalKelompokHuruf: kelompokHuruf,
      originalKodeLayanan: item.kodeLayanan,
      kodeLayanan: item.kodeLayanan,
      nama: item.nama,
      sasaran: item.sasaran,
      deskripsi: item.deskripsi,
      labelPanduan: item.labelPanduan,
      urlPanduan: item.urlPanduan || '',
      hasFormulir: Boolean(item.urlFormulir),
      labelFormulir: item.labelFormulir || 'Formulir Pengajuan',
      urlFormulir: item.urlFormulir || '',
    });
    setIsModalOpen(true);
  };

  const handleOpenAddModal = (defaultHuruf?: string) => {
    const targetHuruf = defaultHuruf || catalog[0]?.huruf || 'A';
    setModalMode('add');
    setShowDetailFields(true);
    setFormError(null);
    setFormState({
      ...EMPTY_FORM,
      kelompokHuruf: targetHuruf,
      originalKelompokHuruf: targetHuruf,
      kodeLayanan: generateNextCode(targetHuruf),
    });
    setIsModalOpen(true);
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setActionFeedback(null);

    const kodeLayanan = formState.kodeLayanan.trim();
    const nama = formState.nama.trim();
    const deskripsi = formState.deskripsi.trim();
    const labelPanduan = formState.labelPanduan.trim() || 'Panduan & Syarat (PDF)';
    const urlPanduan = formState.urlPanduan.trim();
    const urlFormulir = formState.hasFormulir ? formState.urlFormulir.trim() : '';
    const labelFormulir = formState.hasFormulir
      ? formState.labelFormulir.trim() || 'Formulir Pengajuan'
      : '';

    if (!kodeLayanan) {
      setFormError('Kode layanan wajib diisi.');
      return;
    }
    if (nama.length < 2) {
      setFormError('Nama layanan wajib diisi minimal 2 karakter.');
      return;
    }
    if (deskripsi.length < 5) {
      setFormError('Deskripsi layanan wajib diisi minimal 5 karakter.');
      return;
    }
    if (urlPanduan && !isValidHttpUrl(urlPanduan)) {
      setFormError('URL Link Panduan tidak valid. Pastikan diawali dengan http:// atau https://.');
      return;
    }
    if (formState.hasFormulir) {
      if (!urlFormulir) {
        setFormError('URL Link Pengajuan wajib diisi jika opsi link pengajuan diaktifkan.');
        return;
      }
      if (!isValidHttpUrl(urlFormulir)) {
        setFormError('URL Link Pengajuan tidak valid. Pastikan diawali dengan http:// atau https://.');
        return;
      }
    }

    const updatedItem: LayananSimpelSdm = {
      kodeLayanan,
      nama,
      sasaran: formState.sasaran,
      deskripsi,
      labelPanduan,
      urlPanduan,
      ...(formState.hasFormulir && urlFormulir
        ? {
            labelFormulir,
            urlFormulir,
          }
        : {}),
    };

    const nextCatalog: KelompokLayananSimpelSdm[] = catalog.map((group) => ({
      ...group,
      layanan: [...group.layanan],
    }));

    if (modalMode === 'edit') {
      if (formState.originalKelompokHuruf === formState.kelompokHuruf) {
        const targetGroup = nextCatalog.find((g) => g.huruf === formState.kelompokHuruf);
        if (!targetGroup) {
          setFormError('Kelompok layanan tujuan tidak ditemukan.');
          return;
        }
        const idx = targetGroup.layanan.findIndex(
          (item) => item.kodeLayanan === formState.originalKodeLayanan
        );
        if (idx === -1) {
          setFormError('Data layanan tidak ditemukan.');
          return;
        }
        targetGroup.layanan[idx] = updatedItem;
      } else {
        const oldGroup = nextCatalog.find((g) => g.huruf === formState.originalKelompokHuruf);
        const newGroup = nextCatalog.find((g) => g.huruf === formState.kelompokHuruf);
        if (!newGroup) {
          setFormError('Kelompok layanan tujuan tidak ditemukan.');
          return;
        }
        if (oldGroup) {
          oldGroup.layanan = oldGroup.layanan.filter(
            (item) => item.kodeLayanan !== formState.originalKodeLayanan
          );
        }
        newGroup.layanan.push(updatedItem);
      }
    } else {
      const targetGroup = nextCatalog.find((g) => g.huruf === formState.kelompokHuruf);
      if (!targetGroup) {
        setFormError('Kelompok layanan tujuan tidak ditemukan.');
        return;
      }
      targetGroup.layanan.push(updatedItem);
    }

    setIsSaving(true);
    const res = await updateSimpelSdmLayanan(nextCatalog);
    setIsSaving(false);

    if (res.success && res.data) {
      setCatalog(res.data);
      setIsModalOpen(false);
      setActionFeedback({
        type: 'success',
        message:
          modalMode === 'edit'
            ? `Link layanan ${updatedItem.kodeLayanan} (${updatedItem.nama}) berhasil diperbarui.`
            : `Layanan baru ${updatedItem.kodeLayanan} (${updatedItem.nama}) berhasil ditambahkan.`,
      });
    } else {
      setFormError(res.error || 'Gagal menyimpan perubahan link SIMPEL SDM.');
    }
  };

  const executeDelete = async () => {
    if (!deleteConfirmItem) return;
    setIsDeleting(true);
    setActionFeedback(null);

    const nextCatalog = catalog.map((group) => {
      if (group.huruf !== deleteConfirmItem.kelompokHuruf) return group;
      return {
        ...group,
        layanan: group.layanan.filter(
          (item) => item.kodeLayanan !== deleteConfirmItem.item.kodeLayanan
        ),
      };
    });

    const res = await updateSimpelSdmLayanan(nextCatalog);
    setIsDeleting(false);

    if (res.success && res.data) {
      setCatalog(res.data);
      setActionFeedback({
        type: 'success',
        message: `Layanan ${deleteConfirmItem.item.kodeLayanan} berhasil dihapus.`,
      });
    } else {
      setActionFeedback({
        type: 'error',
        message: res.error || 'Gagal menghapus layanan SIMPEL SDM.',
      });
    }
    setDeleteConfirmItem(null);
  };

  const executeResetDefault = async () => {
    setIsResetting(true);
    setActionFeedback(null);
    const defaults = cloneDefaultSimpelSdmLayanan();
    const res = await updateSimpelSdmLayanan(defaults);
    setIsResetting(false);

    if (res.success && res.data) {
      setCatalog(res.data);
      setActionFeedback({
        type: 'success',
        message: 'Seluruh link layanan SIMPEL SDM berhasil dikembalikan ke pengaturan bawaan.',
      });
    } else {
      setActionFeedback({
        type: 'error',
        message: res.error || 'Gagal mengembalikan data bawaan SIMPEL SDM.',
      });
    }
    setShowResetConfirm(false);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mb-2">
            <Link2 className="w-3.5 h-3.5" />
            Manajemen Tautan Layanan Kepegawaian
          </div>
          <h1 className="text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Manajemen Link SIMPEL SDM
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1 text-sm">
            Kelola dan perbarui tautan <strong>Panduan (Google Drive/PDF)</strong> serta{' '}
            <strong>Formulir Pengajuan</strong> yang tampil pada halaman publik{' '}
            <span className="font-mono text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
              /SIMPEL-SDM
            </span>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/SIMPEL-SDM"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-emerald-500 text-slate-700 dark:text-slate-200 text-sm font-medium rounded-xl transition-colors shadow-xs"
          >
            <ExternalLink className="w-4 h-4 text-emerald-600" />
            Lihat Halaman Publik
          </Link>
          <button
            type="button"
            onClick={() => setShowResetConfirm(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-sm font-medium rounded-xl transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Default
          </button>
          <button
            type="button"
            onClick={() => handleOpenAddModal()}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm shadow-emerald-600/20"
          >
            <Plus className="w-4 h-4" />
            Tambah Layanan
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {actionFeedback && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-sm ${
            actionFeedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {actionFeedback.type === 'success' ? (
              <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{actionFeedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionFeedback(null)}
            className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Tutup notifikasi"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <Link2 className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Total Layanan
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.totalLayanan}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Link Panduan Aktif
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.totalPanduan}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
            <FileSpreadsheet className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Link Pengajuan Aktif
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.totalPengajuan}
            </p>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex items-center gap-4 shadow-xs">
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Panduan Belum Diisi
            </p>
            <p className="text-2xl font-bold text-slate-900 dark:text-white">
              {stats.belumAdaPanduan}
            </p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari kode, nama layanan, label, atau URL link..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setKelompokFilter('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
              kelompokFilter === 'ALL'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            Semua Kelompok
          </button>
          {catalog.map((group) => (
            <button
              key={group.huruf}
              type="button"
              onClick={() => setKelompokFilter(group.huruf)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                kelompokFilter === group.huruf
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              Kelompok {group.huruf} ({group.layanan.length})
            </button>
          ))}
        </div>
      </div>

      {/* Main Content List */}
      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
          <TableSkeleton />
        </div>
      ) : filteredCatalog.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center space-y-2">
          <p className="text-slate-800 dark:text-white font-semibold">
            Tidak ada layanan yang cocok dengan pencarian Anda.
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Coba ubah kata kunci pencarian atau pilih filter &ldquo;Semua Kelompok&rdquo;.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredCatalog.map((kelompok) => (
            <section
              key={kelompok.huruf}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs overflow-hidden"
            >
              {/* Group Header */}
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-lg bg-emerald-600 text-white font-bold text-sm flex items-center justify-center shrink-0 mt-0.5">
                    {kelompok.huruf}
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      {kelompok.judul}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {kelompok.subjudul}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleOpenAddModal(kelompok.huruf)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 rounded-lg transition-colors self-start sm:self-center"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah di Kelompok {kelompok.huruf}
                </button>
              </div>

              {/* Services List */}
              {kelompok.layanan.length === 0 ? (
                <div className="px-6 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
                  Belum ada layanan pada kelompok ini.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {kelompok.layanan.map((item) => {
                    const hasPanduan = isValidHttpUrl(item.urlPanduan);
                    const hasFormulir = Boolean(
                      item.urlFormulir && isValidHttpUrl(item.urlFormulir)
                    );
                    const ditutup = isClosedFormUrl(item.urlFormulir);

                    return (
                      <div
                        key={item.kodeLayanan}
                        className="p-5 hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                          {/* Left: Info */}
                          <div className="space-y-1.5 xl:w-5/12">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-mono font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded">
                                {item.kodeLayanan}
                              </span>
                              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
                                Sasaran: {item.sasaran}
                              </span>
                              {ditutup && (
                                <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 px-2 py-0.5 rounded-full">
                                  Formulir ditutup
                                </span>
                              )}
                            </div>
                            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                              {item.nama}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                              {item.deskripsi}
                            </p>
                          </div>

                          {/* Middle: Link Panduan & Link Pengajuan */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 xl:flex-1">
                            {/* Link Panduan Box */}
                            <div
                              className={`p-3 rounded-xl border space-y-1 min-w-0 ${
                                hasPanduan
                                  ? 'bg-blue-50/60 dark:bg-blue-950/20 border-blue-200/80 dark:border-blue-900/50'
                                  : 'bg-amber-50/70 dark:bg-amber-950/20 border-dashed border-amber-300 dark:border-amber-800'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                                    hasPanduan
                                      ? 'text-blue-700 dark:text-blue-400'
                                      : 'text-amber-700 dark:text-amber-400'
                                  }`}
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  Link Panduan
                                </span>
                                {hasPanduan && (
                                  <a
                                    href={item.urlPanduan}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline shrink-0"
                                  >
                                    Buka
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                              {hasPanduan ? (
                                <>
                                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {item.labelPanduan}
                                  </p>
                                  <p
                                    className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate"
                                    title={item.urlPanduan}
                                  >
                                    {item.urlPanduan}
                                  </p>
                                </>
                              ) : (
                                <p className="text-xs text-amber-700 dark:text-amber-300 font-medium pt-1">
                                  Belum diisi — klik Edit Link untuk menambahkan URL panduan
                                </p>
                              )}
                            </div>

                            {/* Link Pengajuan Box */}
                            <div
                              className={`p-3 rounded-xl border space-y-1 min-w-0 ${
                                hasFormulir
                                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/50'
                                  : 'bg-slate-50 dark:bg-slate-800/40 border-dashed border-slate-300 dark:border-slate-700'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span
                                  className={`text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                                    hasFormulir
                                      ? 'text-emerald-700 dark:text-emerald-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  <FileSpreadsheet className="w-3.5 h-3.5" />
                                  Link Pengajuan
                                </span>
                                {hasFormulir && item.urlFormulir && (
                                  <a
                                    href={item.urlFormulir}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
                                  >
                                    Buka
                                    <ExternalLink className="w-3 h-3" />
                                  </a>
                                )}
                              </div>
                              {hasFormulir && item.urlFormulir ? (
                                <>
                                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                                    {item.labelFormulir || 'Formulir Pengajuan'}
                                  </p>
                                  <p
                                    className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate"
                                    title={item.urlFormulir}
                                  >
                                    {item.urlFormulir}
                                  </p>
                                </>
                              ) : (
                                <p className="text-xs text-slate-400 dark:text-slate-500 italic pt-1">
                                  Tidak menggunakan formulir pengajuan daring
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Right: Actions */}
                          <div className="flex items-center gap-2 shrink-0 self-end xl:self-center">
                            <button
                              type="button"
                              onClick={() => handleOpenEditModal(kelompok.huruf, item)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl transition-colors shadow-xs"
                            >
                              <Edit className="w-3.5 h-3.5" />
                              Edit Link
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteConfirmItem({ kelompokHuruf: kelompok.huruf, item })
                              }
                              className="p-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-xl border border-transparent hover:border-rose-200 dark:hover:border-rose-900 transition-colors"
                              title={`Hapus layanan ${item.kodeLayanan}`}
                              aria-label={`Hapus layanan ${item.kodeLayanan}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Modal Edit / Tambah Layanan & Link */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-8"
          >
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 bg-slate-50 dark:bg-slate-800/50">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {modalMode === 'edit'
                    ? `Edit Link Layanan ${formState.originalKodeLayanan}`
                    : 'Tambah Layanan SIMPEL SDM'}
                </h3>
                {modalMode === 'edit' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {formState.nama}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/60 dark:hover:bg-slate-700/60 transition-colors"
                aria-label="Tutup modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveService}>
              <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
                {/* Inline Error Banner */}
                {formError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-sm flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{formError}</span>
                  </div>
                )}

                {/* Section 1: Link Panduan */}
                <div className="p-4 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/50 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-blue-800 dark:text-blue-300 flex items-center gap-2">
                      <BookOpen className="w-4 h-4" />
                      Link Panduan (SOP / Syarat / Format Berkas)
                    </h4>
                    {isValidHttpUrl(formState.urlPanduan) && (
                      <a
                        href={formState.urlPanduan}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        Uji Link
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      Label Tombol Panduan
                    </label>
                    <input
                      type="text"
                      value={formState.labelPanduan}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, labelPanduan: e.target.value }))
                      }
                      placeholder="Contoh: SOP & Dokumen Syarat (PDF)"
                      className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                      URL Link Panduan
                    </label>
                    <input
                      type="url"
                      value={formState.urlPanduan}
                      onChange={(e) =>
                        setFormState((prev) => ({ ...prev, urlPanduan: e.target.value }))
                      }
                      placeholder="https://drive.google.com/file/d/..."
                      className="w-full px-3.5 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/40 text-slate-900 dark:text-white"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                      Masukkan URL lengkap diawali <code>https://</code> (kosongkan jika panduan PDF belum tersedia).
                    </p>
                  </div>
                </div>

                {/* Section 2: Link Pengajuan */}
                <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-900/50 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                      <FileSpreadsheet className="w-4 h-4" />
                      Link Pengajuan / Formulir Daring
                    </h4>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={formState.hasFormulir}
                        onChange={(e) =>
                          setFormState((prev) => ({ ...prev, hasFormulir: e.target.checked }))
                        }
                        className="w-4 h-4 rounded accent-emerald-600"
                      />
                      Aktifkan Link Pengajuan
                    </label>
                  </div>

                  {formState.hasFormulir ? (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                          Label / Judul Formulir Pengajuan
                        </label>
                        <input
                          type="text"
                          value={formState.labelFormulir}
                          onChange={(e) =>
                            setFormState((prev) => ({ ...prev, labelFormulir: e.target.value }))
                          }
                          placeholder="Contoh: Formulir Usul KP"
                          className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            URL Link Pengajuan <span className="text-rose-500">*</span>
                          </label>
                          {isValidHttpUrl(formState.urlFormulir) && (
                            <a
                              href={formState.urlFormulir}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
                            >
                              Uji Link
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>
                        <input
                          type="url"
                          value={formState.urlFormulir}
                          onChange={(e) =>
                            setFormState((prev) => ({ ...prev, urlFormulir: e.target.value }))
                          }
                          placeholder="https://docs.google.com/forms/d/e/..."
                          required={formState.hasFormulir}
                          className="w-full px-3.5 py-2 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white"
                        />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                          Masukkan tautan Google Form, forms.gle, atau portal pengajuan resmi. Jika URL mengandung <code>closedform</code>, kartu publik otomatis menampilkan badge &ldquo;Formulir ditutup&rdquo;.
                        </p>
                      </div>
                    </>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Tombol Ajukan tidak akan ditampilkan pada kartu layanan ini (hanya tombol Panduan yang tampil).
                    </p>
                  )}
                </div>

                {/* Section 3: Detail Layanan (Collapsible on edit, open on add) */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowDetailFields((prev) => !prev)}
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800/50 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <span>
                      Informasi Detail Layanan (Kelompok, Kode, Nama, Sasaran, Deskripsi)
                    </span>
                    {showDetailFields ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {showDetailFields && (
                    <div className="p-4 space-y-3.5 bg-white dark:bg-slate-900">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Kelompok
                          </label>
                          <select
                            value={formState.kelompokHuruf}
                            onChange={(e) => {
                              const nextHuruf = e.target.value;
                              setFormState((prev) => ({
                                ...prev,
                                kelompokHuruf: nextHuruf,
                                kodeLayanan:
                                  modalMode === 'add'
                                    ? generateNextCode(nextHuruf)
                                    : prev.kodeLayanan,
                              }));
                            }}
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white"
                          >
                            {catalog.map((g) => (
                              <option key={g.huruf} value={g.huruf}>
                                Kelompok {g.huruf}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Kode Layanan <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            value={formState.kodeLayanan}
                            onChange={(e) =>
                              setFormState((prev) => ({ ...prev, kodeLayanan: e.target.value }))
                            }
                            placeholder="Contoh: A.1"
                            required
                            className="w-full px-3 py-2 text-sm font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            Sasaran
                          </label>
                          <select
                            value={formState.sasaran}
                            onChange={(e) =>
                              setFormState((prev) => ({
                                ...prev,
                                sasaran: e.target.value as SasaranLayanan,
                              }))
                            }
                            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white"
                          >
                            {SASARAN_LAYANAN_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Nama Layanan <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={formState.nama}
                          onChange={(e) =>
                            setFormState((prev) => ({ ...prev, nama: e.target.value }))
                          }
                          placeholder="Contoh: Usul Kenaikan Pangkat (KP) PNS"
                          required
                          className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Deskripsi Singkat <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                          rows={3}
                          value={formState.deskripsi}
                          onChange={(e) =>
                            setFormState((prev) => ({ ...prev, deskripsi: e.target.value }))
                          }
                          placeholder="Jelaskan secara singkat tujuan dan cakupan layanan kepegawaian ini..."
                          required
                          className="w-full px-3.5 py-2 text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/40 text-slate-900 dark:text-white resize-y"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition-colors"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm disabled:opacity-60"
                >
                  {isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  {isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {/* Inline Delete Confirmation Modal */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-6 space-y-3">
              <div className="w-11 h-11 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <Trash2 className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Konfirmasi Hapus Layanan
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Apakah Anda yakin ingin menghapus layanan{' '}
                <strong className="text-slate-900 dark:text-white">
                  {deleteConfirmItem.item.kodeLayanan} — {deleteConfirmItem.item.nama}
                </strong>{' '}
                dari halaman SIMPEL SDM?
              </p>
            </div>
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                disabled={isDeleting}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
              >
                {isDeleting && <Loader2 className="w-4 h-4 animate-spin" />}
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Inline Reset Default Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-md border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-6 space-y-3">
              <div className="w-11 h-11 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <RotateCcw className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Konfirmasi Reset ke Pengaturan Bawaan
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Tindakan ini akan mengembalikan seluruh 20 layanan, link panduan, dan link pengajuan SIMPEL SDM ke pengaturan awal sistem. Lanjutkan?
              </p>
            </div>
            <div className="px-6 py-4 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                disabled={isResetting}
                className="px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={executeResetDefault}
                disabled={isResetting}
                className="inline-flex items-center gap-2 px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-60"
              >
                {isResetting && <Loader2 className="w-4 h-4 animate-spin" />}
                Ya, Reset Default
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
