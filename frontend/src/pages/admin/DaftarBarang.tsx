import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faArrowsLeftRight,
  faBoxOpen,
  faDownload,
  faPenToSquare,
  faPlus,
  faRotate,
  faTrashCan,
  faTriangleExclamation,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import {
  bulkStatusBarang,
  createBarang,
  deleteBarang,
  exportBarang,
  getBarangPage,
  getBarangSummary,
  updateBarang,
  type Barang,
  type BarangStatusSummary,
  type CreateBarangPayload,
  type StatusBarang,
  type UpdateBarangPayload,
} from "../../api/barang";
import { getProducts, type Product } from "../../api/products";
import { getColors, getSizes, getStyles } from "../../api/masterData";
import { getGudangList, type Gudang } from "../../api/gudang";
import { batchLabel, getBatches, type Batch } from "../../api/batch";
import { catatMutasi, catatMutasiBulk } from "../../api/mutasi";
import { HeaderSection } from "../../components/admin/DaftarBarang/HeaderSection";
import { FilterSection } from "../../components/admin/DaftarBarang/FilterSection";
import { BarangTable } from "../../components/admin/DaftarBarang/BarangTable";
import { Pagination } from "../../components/admin/DaftarBarang/Pagination";
import { HangtagModal } from "../../components/admin/DaftarBarang/HangtagModal";
import { RiwayatModal } from "../../components/admin/DaftarBarang/RiwayatModal";
import { BarangImportModal } from "../../components/admin/DaftarBarang/BarangImportModal";
import { BarangTabs } from "../../components/admin/DaftarBarang/BarangTabs";
import { RekapSection } from "../../components/admin/DaftarBarang/RekapSection";
import { useLiveSocketContext } from "../../lib/LiveSocketContext";
import { getUser, hasPermission } from "../../api/auth";
import { downloadCsv } from "../../lib/csv";
import { useStatusOptions, type StatusOption } from "../../lib/useStatusOptions";

type Option = { id: number; nama: string };
type FormState = {
  variantId: string;
  batchId: string;
  batchDetach: boolean;
  kodeBarang: string;
  tanggal: string;
  status: StatusBarang;
  keterangan: string;
};
type Result = { key: string; rows: Barang[]; totalPages: number; total: number; error: string | null };

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]/50";
const FIELD =
  "h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/20 disabled:bg-slate-50 disabled:opacity-60";
const LABEL = "flex flex-col gap-1.5 text-xs font-semibold text-slate-600";
const BTN = `inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const BTN_PRIMARY = `${BTN} bg-[#1E3A5F] text-white hover:bg-[#162C48]`;
const BTN_GHOST = `${BTN} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const BTN_DANGER = `${BTN} bg-[#EF4444] text-white hover:bg-red-600`;

const BAR_BTN =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]/50";
const BAR_GHOST = `${BAR_BTN} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const BAR_PRIMARY = `${BAR_BTN} bg-[#1E3A5F] text-white hover:bg-[#162C48]`;
const BAR_DANGER = `${BAR_BTN} bg-[#EF4444] text-white hover:bg-red-600`;

const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const num = (s: string) => (s ? Number(s) : undefined);
// Tanggal disimpan sebagai ISO dari tengah malam lokal; baca kembali sebagai tanggal lokal, bukan potongan UTC.
const toLocalDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("sv-SE") : "");
const toDateParam = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const variantLabel = (v: Barang["variant"]) => `${v.product.nama} / ${v.style.nama} / ${v.color.nama} / ${v.size.nama}`;

function toast(message: string, type: "success" | "error" = "success") {
  window.dispatchEvent(new CustomEvent("app:toast", { detail: { type, message } }));
}

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

const formatDateParam = (value: string) =>
  new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

function formatRelativeTime(date: string, nowMs: number) {
  const minutes = Math.floor((nowMs - new Date(date).getTime()) / 60000);
  if (minutes < 1) return "baru saja";
  if (minutes < 60) return `${minutes} menit lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} hari lalu`;
  return `${Math.floor(days / 7)} minggu lalu`;
}

function Modal({ eyebrow, title, onClose, children, footer, narrow }: { eyebrow?: string; title: ReactNode; onClose: () => void; children?: ReactNode; footer: ReactNode; narrow?: boolean }) {
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1C2E]/50 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl ${narrow ? "sm:max-w-md" : "sm:max-w-lg"}`}
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0088C0]">{eyebrow}</p>}
            <h2 className="truncate text-base font-bold text-slate-900">{title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 ${FOCUS}`}>
            ✕
          </button>
        </div>
        {children && <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>}
        <div className="flex gap-2 border-t border-slate-100 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [&>*]:flex-1 sm:justify-end sm:[&>*]:flex-none">
          {footer}
        </div>
      </div>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string | null }) {
  return msg ? <p role="alert" className="mb-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#EF4444]">{msg}</p> : null;
}

function BarangForm({
  mode,
  value,
  onChange,
  variantOptions,
  statusOptions,
  productsError,
}: {
  mode: "create" | "edit";
  value: FormState;
  onChange: (patch: Partial<FormState>) => void;
  variantOptions: Option[];
  statusOptions: StatusOption[];
  productsError: string | null;
}) {
  const create = mode === "create";
  return (
    <div className="grid gap-3">
      <label className={LABEL}>
        Variant{create && " *"}
        <select className={FIELD} value={value.variantId} onChange={(e) => onChange({ variantId: e.target.value })}>
          {create && <option value="">Pilih variant…</option>}
          {variantOptions.map((o) => (
            <option key={o.id} value={String(o.id)}>
              {o.nama}
            </option>
          ))}
        </select>
        {productsError && <span className="font-normal text-[#EF4444]">{productsError}</span>}
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={LABEL}>
          Batch ID{create && " (opsional)"}
          <input
            type="number"
            inputMode="numeric"
            className={FIELD}
            placeholder={create ? "Kosong = batch aktif" : "ID batch"}
            value={value.batchId}
            disabled={value.batchDetach}
            onChange={(e) => onChange({ batchId: e.target.value })}
          />
          {!create && (
            <span className="flex items-center gap-1.5 font-normal text-slate-500">
              <input type="checkbox" checked={value.batchDetach} onChange={(e) => onChange({ batchDetach: e.target.checked })} className="accent-[#1E3A5F]" />
              Lepas dari batch
            </span>
          )}
        </label>
        <label className={LABEL}>
          Status
          <select className={FIELD} value={value.status} onChange={(e) => onChange({ status: e.target.value })}>
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={LABEL}>
        Kode barang{create && " (opsional, unik)"}
        <input className={`${FIELD} font-mono`} placeholder={create ? "Kosong = otomatis BCxxx-…" : ""} value={value.kodeBarang} onChange={(e) => onChange({ kodeBarang: e.target.value })} />
      </label>
      <label className={LABEL}>
        Tanggal{create && " (opsional)"}
        <input type="date" className={FIELD} value={value.tanggal} onChange={(e) => onChange({ tanggal: e.target.value })} />
      </label>
      <label className={LABEL}>
        Keterangan {create ? "(opsional, masuk riwayat)" : "(hanya jika status diubah)"}
        <textarea
          className={`${FIELD} h-auto min-h-[80px] py-2.5`}
          placeholder={create ? "Barang dibuat (manual)" : "Keterangan riwayat"}
          value={value.keterangan}
          onChange={(e) => onChange({ keterangan: e.target.value })}
        />
      </label>
    </div>
  );
}

const EMPTY_FORM: FormState = { variantId: "", batchId: "", batchDetach: false, kodeBarang: "", tanggal: "", status: "REGISTER", keterangan: "" };

function TableSkeleton() {
  return (
    <section
      aria-label="Memuat data barang"
      aria-busy="true"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="h-3.5 w-24 animate-pulse rounded bg-slate-200" />
          <div className="h-4 w-8 animate-pulse rounded-full bg-slate-100" />
        </div>
        <div className="hidden gap-2 sm:flex">
          <div className="h-8 w-24 animate-pulse rounded-lg bg-slate-100" />
          <div className="h-8 w-20 animate-pulse rounded-lg bg-slate-100" />
        </div>
      </div>
      <div className="divide-y divide-slate-100">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center gap-4 px-4 py-3.5">
            <div className="h-4 w-4 shrink-0 animate-pulse rounded bg-slate-200" />
            <div className="h-3.5 w-40 shrink-0 animate-pulse rounded bg-slate-200" />
            <div className="hidden h-3.5 flex-1 animate-pulse rounded bg-slate-100 sm:block" />
            <div className="ml-auto h-5 w-24 shrink-0 animate-pulse rounded-full bg-slate-100" />
            <div className="hidden h-3.5 w-16 shrink-0 animate-pulse rounded bg-slate-100 md:block" />
            <div className="hidden h-3.5 w-20 shrink-0 animate-pulse rounded bg-slate-100 lg:block" />
          </div>
        ))}
      </div>
    </section>
  );
}

function DaftarBarang() {
  const { options: statusOptions } = useStatusOptions();
  const { subscribe } = useLiveSocketContext();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [variantFilter, setVariantFilter] = useState("");
  const [styleFilter, setStyleFilter] = useState("");
  const [colorFilter, setColorFilter] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [batchFilter, setBatchFilter] = useState("");
  const [tanggalAwal, setTanggalAwal] = useState("");
  const [tanggalAkhir, setTanggalAkhir] = useState("");
  const [hanyaPernahRetur, setHanyaPernahRetur] = useState(false);
  const [tanpaDus, setTanpaDus] = useState(false);
  const [gudangFilter, setGudangFilter] = useState("");
  const [tanpaGudang, setTanpaGudang] = useState(false);
  const [gudangOptions, setGudangOptions] = useState<Gudang[]>([]);
  const [batchOptions, setBatchOptions] = useState<Batch[]>([]);
  const [batchError, setBatchError] = useState<string | null>(null);
  const [datePreset, setDatePreset] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(20);
  const [result, setResult] = useState<Result | null>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [styleOptions, setStyleOptions] = useState<Option[]>([]);
  const [colorOptions, setColorOptions] = useState<Option[]>([]);
  const [sizeOptions, setSizeOptions] = useState<Option[]>([]);

  const [now, setNow] = useState(() => Date.now());
  const [isExporting, setIsExporting] = useState(false);
  const [summary, setSummary] = useState<BarangStatusSummary | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(() => new Set());
  const [selectedBarang, setSelectedBarang] = useState<Barang | null>(null);
  const [riwayatBarang, setRiwayatBarang] = useState<Barang | null>(null);
  const [showImport, setShowImport] = useState(false);

  const [formMode, setFormMode] = useState<"create" | "edit" | null>(null);
  const [editingBarang, setEditingBarang] = useState<Barang | null>(null);
  const [mutasiBarang, setMutasiBarang] = useState<Barang | null>(null);
  const [mutasiTujuan, setMutasiTujuan] = useState("");
  const [mutasiKeterangan, setMutasiKeterangan] = useState("");
  const [showBulkMutasi, setShowBulkMutasi] = useState(false);
  const [bulkTujuan, setBulkTujuan] = useState("");
  const [bulkKeterangan, setBulkKeterangan] = useState("");
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [pendingDelete, setPendingDelete] = useState<{ kind: "single"; barang: Barang } | { kind: "bulk" } | null>(null);
  const [showBulkEdit, setShowBulkEdit] = useState(false);
  const [bulk, setBulk] = useState({ status: "", tanggal: "", keterangan: "" });
  const [busy, setBusy] = useState(false);
  const [crudError, setCrudError] = useState<string | null>(null);

  const reqRef = useRef(0);

  const loadSummary = useCallback(() => {
    return getBarangSummary()
      .then((raw) => {
        setSummary(raw);
        setSummaryError(null);
      })
      .catch((e) => {
        setSummaryError(errMsg(e, "Gagal memuat ringkasan status barang"));
      })
      .finally(() => {
        setSummaryLoading(false);
      });
  }, []);

  useEffect(() => {
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 400);
    return () => window.clearTimeout(t);
  }, [search]);

  useEffect(() => {
    getProducts()
      .then(setProducts)
      .catch(() => setProductsError("Gagal memuat daftar variant — filter dan form variant tidak tersedia"));
    const toOptions = (rows: Option[]) => rows.map((r) => ({ id: r.id, nama: r.nama }));
    getStyles().then((r) => setStyleOptions(toOptions(r))).catch(() => setStyleOptions([]));
    getColors().then((r) => setColorOptions(toOptions(r))).catch(() => setColorOptions([]));
    getSizes().then((r) => setSizeOptions(toOptions(r))).catch(() => setSizeOptions([]));
    getGudangList().then(setGudangOptions).catch(() => setGudangOptions([]));
    getBatches()
      .then(setBatchOptions)
      .catch((e) => setBatchError(errMsg(e, "Gagal memuat daftar batch")));
  }, []);

  const matchesAttr = useCallback(
    (v: { styleId: number; colorId: number; sizeId: number }) =>
      (!styleFilter || String(v.styleId) === styleFilter) &&
      (!colorFilter || String(v.colorId) === colorFilter) &&
      (!sizeFilter || String(v.sizeId) === sizeFilter),
    [styleFilter, colorFilter, sizeFilter],
  );

  const filterVariantOptions = useMemo(
    () =>
      products
        .flatMap((p) =>
          p.variants.filter(matchesAttr).map((v) => ({ id: v.id, nama: `${p.nama} / ${v.style.nama} / ${v.color.nama} / ${v.size.nama}` })),
        )
        .sort((a, b) => a.nama.localeCompare(b.nama)),
    [products, matchesAttr],
  );

  const formVariantOptions = useMemo(() => {
    const all = products
      .flatMap((p) => p.variants.map((v) => ({ id: v.id, nama: `${p.nama} / ${v.style.nama} / ${v.color.nama} / ${v.size.nama}` })))
      .sort((a, b) => a.nama.localeCompare(b.nama));
    const cur = editingBarang?.variant;
    return cur && !all.some((o) => o.id === cur.id) ? [{ id: cur.id, nama: variantLabel(cur) }, ...all] : all;
  }, [products, editingBarang]);

  const effectiveVariant = filterVariantOptions.some((o) => String(o.id) === variantFilter) ? variantFilter : "";
  const hasOtherFilters = Boolean(statusFilter || effectiveVariant || styleFilter || colorFilter || sizeFilter || batchFilter || gudangFilter || tanggalAwal || tanggalAkhir || hanyaPernahRetur || tanpaDus || tanpaGudang);
  const hasActiveFilters = Boolean(search) || hasOtherFilters;


  const filterParams = useMemo(
    () => ({
      variantId: num(effectiveVariant),
      batchId: batchFilter !== "none" ? num(batchFilter) : undefined,
      tanpaBatch: batchFilter === "none" ? true : undefined,
      status: statusFilter || undefined,
      tanggalAwal: tanggalAwal || undefined,
      tanggalAkhir: tanggalAkhir || undefined,
      pernahRetur: hanyaPernahRetur || undefined,
      tanpaDus: tanpaDus || undefined,
      gudangId: num(gudangFilter),
      tanpaGudang: !gudangFilter && tanpaGudang ? true : undefined,
      styleId: num(styleFilter),
      colorId: num(colorFilter),
      sizeId: num(sizeFilter),
    }),
    [effectiveVariant, batchFilter, statusFilter, tanggalAwal, tanggalAkhir, hanyaPernahRetur, tanpaDus, gudangFilter, tanpaGudang, styleFilter, colorFilter, sizeFilter],
  );

  const key = JSON.stringify({ q: debouncedSearch, ...filterParams, page, pageSize });

  const load = useCallback(() => {
    const req = ++reqRef.current;
    const request = getBarangPage({ page, limit: pageSize, q: debouncedSearch || undefined, ...filterParams });
    return request
      .then((data) => {
        if (req !== reqRef.current) return;
        setResult({
          key,
          rows: data.data,
          totalPages: "totalPages" in data.meta ? data.meta.totalPages : 1,
          total: data.meta.total,
          error: null,
        });
      })
      .catch((e) => {
        if (req !== reqRef.current) return;
        setResult((prev) => (prev?.key === key && !prev.error ? prev : { key, rows: [], totalPages: 1, total: 0, error: errMsg(e, "Gagal memuat barang") }));
      });
  }, [key, debouncedSearch, page, pageSize, filterParams]);

  const refreshAll = useCallback(async () => {
    setSummaryLoading(true);
    await Promise.all([load(), loadSummary()]);
  }, [load, loadSummary]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  // Live update: muat ulang diam-diam, digabung per 1 detik agar banjir event scan tidak memicu banyak request.
  useEffect(() => {
    let timer: number | undefined;
    const unsub = subscribe((payload) => {
      if (!payload.type.startsWith("barang.")) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void loadRef.current();
        void loadSummary();
      }, 1000);
    });
    return () => {
      unsub();
      window.clearTimeout(timer);
    };
  }, [subscribe, loadSummary]);

  const isLoading = result?.key !== key;
  const barang = useMemo(() => (result && !isLoading ? result.rows : []), [result, isLoading]);
  const totalBarang = result?.total ?? 0;
  const totalPages = result?.totalPages ?? 1;
  const error = !isLoading ? (result?.error ?? null) : null;
  const visibleSelected = useMemo(() => new Set(barang.filter((b) => selectedIds.has(b.id)).map((b) => b.id)), [barang, selectedIds]);
  const selectedCount = visibleSelected.size;
  const isAdmin = getUser()?.role === "admin";
  const canKelola = isAdmin || hasPermission("BARANG_KELOLA");
  const canUbahStatus = isAdmin || hasPermission("BARANG_UBAH_STATUS");
  const canMutasi = isAdmin || hasPermission("MUTASI_GUDANG");

  const anyModal = formMode !== null || pendingDelete !== null || showBulkEdit || showBulkMutasi || selectedBarang !== null || riwayatBarang !== null || showImport || mutasiBarang !== null;
  const closeAll = useCallback(() => {
    if (busy) return;
    setFormMode(null);
    setPendingDelete(null);
    setShowBulkEdit(false);
    setSelectedBarang(null);
    setRiwayatBarang(null);
    setShowImport(false);
    setMutasiBarang(null);
    setShowBulkMutasi(false);
  }, [busy]);

  useEffect(() => {
    if (!anyModal) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeAll();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [anyModal, closeAll]);

  const resetPage = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };

  // Pencarian memakai endpoint terpisah dari filter; kosongkan kata kunci saat filter lain diubah.
  const resetFilter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setSearch("");
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch("");
    setStatusFilter("");
    setVariantFilter("");
    setStyleFilter("");
    setColorFilter("");
    setSizeFilter("");
    setBatchFilter("");
    setTanggalAwal("");
    setTanggalAkhir("");
    setDatePreset("");
    setHanyaPernahRetur(false);
    setTanpaDus(false);
    setGudangFilter("");
    setTanpaGudang(false);
    setPage(1);
  };

  const handleStatusFilter = (status: string) => {
    setStatusFilter((prev) => (prev.toUpperCase() === status.toUpperCase() ? "" : status));
    // Pencarian dan filter status memakai endpoint berbeda; kosongkan kata kunci agar hasil tidak membingungkan.
    setSearch("");
    setPage(1);
  };

  const activeFilterChips: { key: string; label: string; onClear: () => void }[] = [];
  if (search.trim()) {
    activeFilterChips.push({
      key: "search",
      label: `Cari: "${search.trim()}"`,
      onClear: () => {
        setSearch("");
        setPage(1);
      },
    });
  }
  if (statusFilter) {
    const label = statusOptions.find((option) => option.value === statusFilter)?.label ?? statusFilter;
    activeFilterChips.push({
      key: "status",
      label: `Status: ${label}`,
      onClear: () => {
        setStatusFilter("");
        setPage(1);
      },
    });
  }
  if (effectiveVariant) {
    const option = filterVariantOptions.find((item) => String(item.id) === effectiveVariant);
    activeFilterChips.push({
      key: "variant",
      label: `Varian: ${option?.nama ?? effectiveVariant}`,
      onClear: () => {
        setVariantFilter("");
        setPage(1);
      },
    });
  }
  if (styleFilter) {
    const label = styleOptions.find((option) => String(option.id) === styleFilter)?.nama ?? styleFilter;
    activeFilterChips.push({
      key: "style",
      label: `Style: ${label}`,
      onClear: () => {
        setStyleFilter("");
        setPage(1);
      },
    });
  }
  if (colorFilter) {
    const label = colorOptions.find((option) => String(option.id) === colorFilter)?.nama ?? colorFilter;
    activeFilterChips.push({
      key: "color",
      label: `Warna: ${label}`,
      onClear: () => {
        setColorFilter("");
        setPage(1);
      },
    });
  }
  if (sizeFilter) {
    const label = sizeOptions.find((option) => String(option.id) === sizeFilter)?.nama ?? sizeFilter;
    activeFilterChips.push({
      key: "size",
      label: `Ukuran: ${label}`,
      onClear: () => {
        setSizeFilter("");
        setPage(1);
      },
    });
  }
  if (batchFilter) {
    const selectedBatch = batchOptions.find(
      (option) => String(option.id) === batchFilter,
    );
    const label =
      batchFilter === "none"
        ? "Tanpa batch"
        : selectedBatch
          ? batchLabel(selectedBatch.nomorBatch)
          : batchFilter;
    activeFilterChips.push({
      key: "batch",
      label: `Batch: ${label}`,
      onClear: () => {
        setBatchFilter("");
        setPage(1);
      },
    });
  }
  if (tanggalAwal || tanggalAkhir) {
    const label =
      tanggalAwal && tanggalAkhir
        ? `${formatDateParam(tanggalAwal)} – ${formatDateParam(tanggalAkhir)}`
        : tanggalAwal
          ? `mulai ${formatDateParam(tanggalAwal)}`
          : `sampai ${formatDateParam(tanggalAkhir)}`;
    activeFilterChips.push({
      key: "tanggal",
      label: `Tanggal: ${label}`,
      onClear: () => {
        setTanggalAwal("");
        setTanggalAkhir("");
        setDatePreset("");
        setPage(1);
      },
    });
  }
  if (gudangFilter) {
    const gudang = gudangOptions.find((option) => String(option.id) === gudangFilter);
    activeFilterChips.push({
      key: "gudang",
      label: `Gudang: ${gudang ? `${gudang.kode} - ${gudang.name}` : gudangFilter}`,
      onClear: () => {
        setGudangFilter("");
        setPage(1);
      },
    });
  }
  if (hanyaPernahRetur) {
    activeFilterChips.push({
      key: "retur",
      label: "Pernah retur",
      onClear: () => {
        setHanyaPernahRetur(false);
        setPage(1);
      },
    });
  }
  if (tanpaDus) {
    activeFilterChips.push({
      key: "tanpa-dus",
      label: "Tanpa dus",
      onClear: () => {
        setTanpaDus(false);
        setPage(1);
      },
    });
  }
  if (tanpaGudang) {
    activeFilterChips.push({
      key: "tanpa-gudang",
      label: "Tanpa gudang",
      onClear: () => {
        setTanpaGudang(false);
        setPage(1);
      },
    });
  }

  const toggleSelect = (id: number) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const toggleSelectAll = (checked: boolean) => setSelectedIds(checked ? new Set(barang.map((b) => b.id)) : new Set());

  const afterRemove = (removed: number) => {
    if (removed >= barang.length && page > 1) {
      setPage(page - 1);
      void loadSummary();
    } else {
      refreshAll();
    }
  };

  const openCreate = () => {
    setCrudError(null);
    setEditingBarang(null);
    setForm({ ...EMPTY_FORM, variantId: effectiveVariant });
    setFormMode("create");
  };

  const openEdit = (item: Barang) => {
    setCrudError(null);
    setEditingBarang(item);
    setForm({
      variantId: String(item.variantId),
      batchId: item.batchId ? String(item.batchId) : "",
      batchDetach: false,
      kodeBarang: item.kodeBarang,
      tanggal: toLocalDate(item.tanggal),
      status: item.status,
      keterangan: "",
    });
    setFormMode("edit");
  };

  const openMutasi = (item: Barang) => {
    setCrudError(null);
    setMutasiBarang(item);
    setMutasiTujuan(item.gudangId ? String(item.gudangId) : "");
    setMutasiKeterangan("");
  };

  const submitMutasi = async () => {
    if (!mutasiBarang) return;
    setCrudError(null);
    setBusy(true);
    try {
      await catatMutasi({
        barangId: mutasiBarang.id,
        gudangAsalId: mutasiBarang.gudangId ?? null,
        gudangTujuanId: mutasiTujuan ? Number(mutasiTujuan) : null,
        keterangan: mutasiKeterangan.trim() || undefined,
      });
      setMutasiBarang(null);
      refreshAll();
    } catch (e) {
      setCrudError(e instanceof Error ? e.message : "Gagal mencatat mutasi.");
    } finally {
      setBusy(false);
    }
  };

  const submitForm = async (e?: FormEvent) => {
    e?.preventDefault();
    setCrudError(null);
    const keterangan = form.keterangan.trim();
    const kode = form.kodeBarang.trim();
    try {
      if (formMode === "create") {
        if (!form.variantId) return setCrudError("Variant wajib dipilih");
        const payload: CreateBarangPayload = { variantId: Number(form.variantId), status: form.status };
        if (form.batchId.trim()) payload.batchId = Number(form.batchId);
        if (kode) payload.kodeBarang = kode;
        if (form.tanggal) payload.tanggal = toDateParam(form.tanggal);
        if (keterangan) payload.keterangan = keterangan;
        setBusy(true);
        const created = await createBarang(payload);
        setFormMode(null);
        toast(`Barang ${created.kodeBarang} dibuat`);
        if (page === 1) refreshAll();
        else {
          setPage(1);
          void loadSummary();
        }
        return;
      }
      const orig = editingBarang;
      if (!orig) return;
      const payload: UpdateBarangPayload = {};
      if (form.variantId && Number(form.variantId) !== orig.variantId) payload.variantId = Number(form.variantId);
      if (form.batchDetach) {
        if (orig.batchId !== null) payload.batchId = null;
      } else if (form.batchId.trim() && Number(form.batchId) !== orig.batchId) payload.batchId = Number(form.batchId);
      if (kode && kode !== orig.kodeBarang) payload.kodeBarang = kode;
      if (form.tanggal && form.tanggal !== toLocalDate(orig.tanggal)) payload.tanggal = toDateParam(form.tanggal);
      if (form.status !== orig.status) {
        payload.status = form.status;
        if (keterangan) payload.keterangan = keterangan;
      } else if (keterangan) return setCrudError("Keterangan hanya bisa diisi jika status diubah");
      if (Object.keys(payload).length === 0) return setCrudError("Tidak ada perubahan untuk disimpan");
      setBusy(true);
      const updated = await updateBarang(orig.id, payload);
      setFormMode(null);
      toast(`Barang ${updated.kodeBarang} diperbarui`);
      refreshAll();
    } catch (err) {
      setCrudError(errMsg(err, "Gagal menyimpan barang"));
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    const targets = pendingDelete.kind === "single" ? [pendingDelete.barang] : barang.filter((b) => visibleSelected.has(b.id));
    if (targets.length === 0) return;
    setBusy(true);
    setCrudError(null);
    const failed: Barang[] = [];
    let firstError = "";
    for (const b of targets) {
      try {
        await deleteBarang(b.id);
      } catch (err) {
        failed.push(b);
        firstError ||= errMsg(err, "Gagal menghapus");
      }
    }
    setBusy(false);
    const ok = targets.length - failed.length;
    if (ok > 0) afterRemove(ok);
    if (failed.length === 0) {
      setPendingDelete(null);
      setSelectedIds(new Set());
      toast(targets.length === 1 ? `Barang ${targets[0].kodeBarang} dihapus` : `${ok} barang dihapus`);
    } else {
      setSelectedIds(new Set(failed.map((b) => b.id)));
      if (pendingDelete.kind === "single") setCrudError(firstError);
      else {
        setPendingDelete({ kind: "bulk" });
        setCrudError(`${ok} terhapus, ${failed.length} gagal. Contoh: ${firstError}`);
      }
    }
  };

  const openBulkEdit = () => {
    setCrudError(null);
    setBulk({ status: "", tanggal: "", keterangan: "" });
    setShowBulkEdit(true);
  };

  const openBulkMutasi = () => {
    setCrudError(null);
    setBulkTujuan("");
    setBulkKeterangan("");
    setShowBulkMutasi(true);
  };

  const handleBulkMutasi = async (e: FormEvent) => {
    e.preventDefault();
    const ids = [...visibleSelected];
    if (ids.length === 0) return;
    setBusy(true);
    setCrudError(null);
    try {
      const res = await catatMutasiBulk({
        barangIds: ids,
        gudangTujuanId: bulkTujuan ? Number(bulkTujuan) : null,
        keterangan: bulkKeterangan.trim() || undefined,
      });
      setSelectedIds(new Set());
      setShowBulkMutasi(false);
      refreshAll();
      toast(`${res.summary.success} barang dimutasi`);
    } catch (err) {
      setCrudError(errMsg(err, "Gagal mencatat mutasi massal"));
    } finally {
      setBusy(false);
    }
  };

  const handleBulkEdit = async (e: FormEvent) => {
    e.preventDefault();
    const ids = [...visibleSelected];
    if (ids.length === 0) return;
    const keterangan = bulk.keterangan.trim();
    if (!bulk.status && !bulk.tanggal) return setCrudError("Pilih status dan/atau isi tanggal");
    if (keterangan && !bulk.status) return setCrudError("Keterangan hanya bisa diisi jika status diubah");
    const payload: UpdateBarangPayload = {};
    if (bulk.status) payload.status = bulk.status;
    if (bulk.tanggal) payload.tanggal = toDateParam(bulk.tanggal);
    if (keterangan) payload.keterangan = keterangan;

    setBusy(true);
    setCrudError(null);
    const failedIds: number[] = [];
    let firstError = "";
    try {
      if (payload.tanggal) {
        for (const id of ids) {
          try {
            await updateBarang(id, payload);
          } catch (err) {
            failedIds.push(id);
            firstError ||= errMsg(err, "Gagal memperbarui");
          }
        }
      } else {
        const items = ids.map((id) => ({ id, status: bulk.status, keterangan: payload.keterangan }));
        for (let i = 0; i < items.length; i += 500) {
          const res = await bulkStatusBarang(items.slice(i, i + 500));
          failedIds.push(...res.failed.map((f) => f.id));
          firstError ||= res.failed[0]?.error ?? "";
        }
      }
    } catch (err) {
      setCrudError(errMsg(err, "Gagal memperbarui barang"));
      setBusy(false);
      refreshAll();
      return;
    }
    setBusy(false);
    refreshAll();
    const ok = ids.length - failedIds.length;
    if (failedIds.length === 0) {
      setSelectedIds(new Set());
      setShowBulkEdit(false);
      toast(`${ok} barang diperbarui`);
    } else {
      setSelectedIds(new Set(failedIds));
      setCrudError(`${ok} berhasil, ${failedIds.length} gagal. Contoh: ${firstError || "tidak diketahui"}`);
    }
  };

  const handleBulkExport = () => {
    const selected = barang.filter((b) => visibleSelected.has(b.id));
    if (selected.length === 0) return;
    downloadCsv(`barang-selected-${new Date().toISOString().slice(0, 10)}.csv`, [
      ["id", "kodeBarang", "status", "produk", "varian", "batch", "createdAt"],
      ...selected.map((b) => [
        b.id,
        b.kodeBarang,
        b.status,
        b.variant.product.nama,
        `${b.variant.style.nama} ${b.variant.color.nama} ${b.variant.size.nama}`,
        b.batch ? `BC${String(b.batch.nomorBatch).padStart(3, "0")}` : "",
        toLocalDate(b.createdAt),
      ]),
    ]);
    toast(`Export ${selected.length} barang terpilih ke CSV`);
  };

  const handleExport = async (format: "json" | "csv") => {
    setIsExporting(true);
    try {
      const blob = await exportBarang({ format, q: debouncedSearch || undefined, ...filterParams });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `barang-export-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast(`Export ${format.toUpperCase()} berhasil`);
    } catch (err) {
      toast(errMsg(err, "Gagal export barang"), "error");
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className={`w-full space-y-4 ${selectedCount > 0 ? "pb-44 sm:pb-24" : ""}`}>
      <BarangTabs />

      <HeaderSection
        totalBarang={summary?.total ?? totalBarang}
        isExporting={isExporting}
        exportDisabled={false}
        onExportCSV={() => void handleExport("csv")}
        onExportJSON={() => void handleExport("json")}
        onCreate={canKelola ? openCreate : undefined}
        onImport={canKelola ? () => setShowImport(true) : undefined}
      />

      <FilterSection
        search={search}
        statusFilter={statusFilter}
        variantFilter={effectiveVariant}
        styleFilter={styleFilter}
        colorFilter={colorFilter}
        sizeFilter={sizeFilter}
        batchFilter={batchFilter}
        batchOptions={batchOptions.map((batch) => ({
          id: batch.id,
          label: `${batchLabel(batch.nomorBatch)} (${batch.status === "AKTIF" ? "Aktif" : "Selesai"})`,
        }))}
        batchError={batchError}
        tanggalAwal={tanggalAwal}
        tanggalAkhir={tanggalAkhir}
        datePreset={datePreset}
        variantOptions={filterVariantOptions}
        styleOptions={styleOptions}
        colorOptions={colorOptions}
        sizeOptions={sizeOptions}
        currentPage={page}
        totalPages={totalPages}
        hasActiveFilters={hasActiveFilters}
        hanyaPernahRetur={hanyaPernahRetur}
        onPernahReturChange={resetFilter(setHanyaPernahRetur)}
        tanpaDus={tanpaDus}
        onTanpaDusChange={resetFilter(setTanpaDus)}
        gudangFilter={gudangFilter}
        gudangOptions={gudangOptions.map((g) => ({ id: g.id, nama: `${g.kode} - ${g.name}` }))}
        statusOptions={statusOptions}
        onGudangChange={resetFilter(setGudangFilter)}
        tanpaGudang={tanpaGudang}
        onTanpaGudangChange={resetFilter(setTanpaGudang)}
        variantError={productsError}
        activeFilterChips={activeFilterChips}
        onSearchChange={resetPage(setSearch)}
        onStatusChange={resetFilter(setStatusFilter)}
        onVariantChange={resetFilter(setVariantFilter)}
        onStyleChange={resetFilter(setStyleFilter)}
        onColorChange={resetFilter(setColorFilter)}
        onSizeChange={resetFilter(setSizeFilter)}
        onBatchChange={resetFilter(setBatchFilter)}
        onDatePresetChange={setDatePreset}
        onTanggalAwalChange={resetFilter(setTanggalAwal)}
        onTanggalAkhirChange={resetFilter(setTanggalAkhir)}
        onResetFilters={handleResetFilters}
      />

      <RekapSection
        summary={summary}
        loading={summaryLoading}
        error={summaryError}
        statusOptions={statusOptions}
        activeStatus={statusFilter}
        onStatusSelect={handleStatusFilter}
        onRetry={() => {
          setSummaryLoading(true);
          void loadSummary();
        }}
      />

      {isLoading ? (
        <TableSkeleton />
      ) : error ? (
        <section role="alert" className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-white px-6 py-12 text-center shadow-sm">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-red-50 text-red-500" aria-hidden="true">
            <FontAwesomeIcon icon={faTriangleExclamation} className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Data barang gagal dimuat</h2>
            <p className="mt-1 max-w-md text-sm text-slate-500">{error}</p>
          </div>
          <button type="button" onClick={() => void load()} className={BTN_GHOST}>
            <FontAwesomeIcon icon={faRotate} className="h-3.5 w-3.5" aria-hidden="true" />
            Coba lagi
          </button>
        </section>
      ) : barang.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center shadow-sm">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400" aria-hidden="true">
            <FontAwesomeIcon icon={faBoxOpen} className="h-5 w-5" />
          </span>
          <h2 className="mt-3 text-base font-semibold text-slate-800">
            {hasActiveFilters ? "Tidak ada barang yang cocok" : "Belum ada data barang"}
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            {hasActiveFilters
              ? "Coba longgarkan filter atau hapus kata kunci pencarian yang sedang aktif."
              : "Tambahkan barang pertama untuk mulai mengelola inventori produksi."}
          </p>
          {!hasActiveFilters && !canKelola ? null : (
            <button
              type="button"
              onClick={hasActiveFilters ? handleResetFilters : openCreate}
              className={`${hasActiveFilters ? BTN_GHOST : BTN_PRIMARY} mt-4`}
            >
              <FontAwesomeIcon icon={hasActiveFilters ? faXmark : faPlus} className="h-3.5 w-3.5" aria-hidden="true" />
              {hasActiveFilters ? "Reset filter" : "Tambah barang"}
            </button>
          )}
        </section>
      ) : (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <BarangTable
            barang={barang}
            currentPage={page}
            pageSize={pageSize}
            totalBarang={totalBarang}
            now={now}
            selectedIds={visibleSelected}
            onToggle={toggleSelect}
            onToggleAll={toggleSelectAll}
            onRowClick={setSelectedBarang}
            onEdit={
              canKelola
                ? openEdit
                : undefined
            }
            onDelete={
              canKelola
                ? (b) => {
                    setCrudError(null);
                    setPendingDelete({ kind: "single", barang: b });
                  }
                : undefined
            }
            onMutasi={canMutasi ? openMutasi : undefined}
            onRiwayat={setRiwayatBarang}
            formatDate={formatDate}
            formatRelativeTime={formatRelativeTime}
            onRefresh={refreshAll}
            footer={
              <>
                  <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                    Baris
                    <select
                      value={String(pageSize)}
                      onChange={(e) => {
                        setPageSize(Number(e.target.value));
                        setPage(1);
                      }}
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none transition focus:border-[#00A8E8] focus:ring-2 focus:ring-[#00A8E8]/20"
                    >
                      {[20, 50, 100, 200].map((size) => (
                        <option key={size} value={String(size)}>
                          {size}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
                </>
            }
          />
        </section>
      )}

      {selectedCount > 0 && (
        <div
          role="region"
          aria-label="Aksi untuk barang terpilih"
          className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4"
        >
          <div className="mx-auto flex max-w-3xl flex-col gap-2 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-[0_18px_40px_-18px_rgba(15,23,42,0.45)] backdrop-blur sm:flex-row sm:items-center sm:gap-3 sm:px-3">
            <div className="flex min-w-0 items-center gap-2 px-1">
              <span className="grid h-7 min-w-7 place-items-center rounded-lg bg-[#00A8E8]/10 px-1.5 text-[11px] font-bold tabular-nums text-[#0088C0]">
                {selectedCount.toLocaleString("id-ID")}
              </span>
              <span className="truncate text-xs font-semibold text-slate-800">barang dipilih</span>
              {selectedCount < barang.length && (
                <button
                  type="button"
                  onClick={() => toggleSelectAll(true)}
                  className="shrink-0 text-[11px] font-semibold text-[#0088C0] transition hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]/50"
                >
                  Pilih semua {barang.length}
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:ml-auto">
              <button type="button" onClick={() => setSelectedIds(new Set())} className={BAR_GHOST}>
                <FontAwesomeIcon icon={faXmark} className="h-3 w-3" aria-hidden="true" />
                Batal
              </button>
              <button type="button" onClick={handleBulkExport} className={BAR_GHOST}>
                <FontAwesomeIcon icon={faDownload} className="h-3 w-3" aria-hidden="true" />
                Export
              </button>
              {canUbahStatus && (
                <button type="button" onClick={openBulkEdit} className={BAR_PRIMARY}>
                  <FontAwesomeIcon icon={faPenToSquare} className="h-3 w-3" aria-hidden="true" />
                  Edit massal
                </button>
              )}
              {canMutasi && (
                <button type="button" onClick={openBulkMutasi} className={BAR_PRIMARY}>
                  <FontAwesomeIcon icon={faArrowsLeftRight} className="h-3 w-3" aria-hidden="true" />
                  Mutasi
                </button>
              )}
              {canKelola && (
                <button
                  type="button"
                  onClick={() => {
                    setCrudError(null);
                    setPendingDelete({ kind: "bulk" });
                  }}
                  className={BAR_DANGER}
                >
                  <FontAwesomeIcon icon={faTrashCan} className="h-3 w-3" aria-hidden="true" />
                  Hapus
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {selectedBarang && (
        <HangtagModal
          barang={selectedBarang}
          products={products}
          onClose={() => setSelectedBarang(null)}
          onRiwayat={() => {
            setRiwayatBarang(selectedBarang);
            setSelectedBarang(null);
          }}
        />
      )}

      {riwayatBarang && <RiwayatModal barangId={riwayatBarang.id} kodeBarang={riwayatBarang.kodeBarang} onClose={() => setRiwayatBarang(null)} />}

      <BarangImportModal
        open={showImport}
        onClose={() => setShowImport(false)}
        variantOptions={formVariantOptions}
        onImported={() => {
          if (page === 1) refreshAll();
          else {
            setPage(1);
            void loadSummary();
          }
        }}
      />

      {formMode && (
        <Modal
          eyebrow={formMode === "create" ? "Tambah barang" : "Edit barang"}
          title={formMode === "create" ? "Buat barang baru" : <span className="font-mono">{editingBarang?.kodeBarang}</span>}
          onClose={closeAll}
          footer={
            <>
              <button type="button" onClick={closeAll} disabled={busy} className={BTN_GHOST}>
                Batal
              </button>
              <button type="submit" form="barang-form" disabled={busy} className={BTN_PRIMARY}>
                {busy ? "Menyimpan…" : "Simpan"}
              </button>
            </>
          }
        >
          <form id="barang-form" onSubmit={(e) => void submitForm(e)}>
            <ErrorBox msg={crudError} />
            {formMode === "create" && <p className="mb-3 text-sm text-slate-500">Kode otomatis jika kosong. Batch kosong = batch AKTIF.</p>}
            <BarangForm
              mode={formMode}
              value={form}
              onChange={(patch) => setForm((f) => ({ ...f, ...patch }))}
              variantOptions={formVariantOptions}
              statusOptions={statusOptions}
              productsError={productsError}
            />
          </form>
        </Modal>
      )}

      {showBulkEdit && (
        <Modal
          eyebrow="Edit massal"
          title={`${selectedCount} barang terpilih`}
          onClose={closeAll}
          footer={
            <>
              <button type="button" onClick={closeAll} disabled={busy} className={BTN_GHOST}>
                Batal
              </button>
              <button type="submit" form="bulk-form" disabled={busy || selectedCount === 0} className={BTN_PRIMARY}>
                {busy ? "Menyimpan…" : `Perbarui ${selectedCount} barang`}
              </button>
            </>
          }
        >
          <form id="bulk-form" onSubmit={(e) => void handleBulkEdit(e)} className="grid gap-3">
            <ErrorBox msg={crudError} />
            <label className={LABEL}>
              Status
              <select className={FIELD} value={bulk.status} onChange={(e) => setBulk((b) => ({ ...b, status: e.target.value }))}>
                <option value="">— Tidak diubah —</option>
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              Tanggal (opsional)
              <input type="date" className={FIELD} value={bulk.tanggal} onChange={(e) => setBulk((b) => ({ ...b, tanggal: e.target.value }))} />
            </label>
            <label className={LABEL}>
              Keterangan (hanya jika status diubah)
              <textarea
                className={`${FIELD} h-auto min-h-[80px] py-2.5`}
                placeholder="Keterangan riwayat"
                value={bulk.keterangan}
                onChange={(e) => setBulk((b) => ({ ...b, keterangan: e.target.value }))}
              />
            </label>
          </form>
        </Modal>
      )}

      {mutasiBarang && (
        <Modal
          eyebrow="Mutasi gudang"
          title={<span className="font-mono">{mutasiBarang.kodeBarang}</span>}
          onClose={closeAll}
          footer={
            <>
              <button type="button" onClick={closeAll} disabled={busy} className={BTN_GHOST}>
                Batal
              </button>
              <button
                type="button"
                onClick={() => void submitMutasi()}
                disabled={busy || mutasiTujuan === (mutasiBarang.gudangId ? String(mutasiBarang.gudangId) : "")}
                className={BTN_PRIMARY}
              >
                {busy ? "Menyimpan…" : "Catat mutasi"}
              </button>
            </>
          }
        >
          <div className="grid gap-3">
            <ErrorBox msg={crudError} />
            <p className="text-sm text-slate-600">
              Lokasi kini:{" "}
              <span className="font-semibold text-slate-900">
                {mutasiBarang.gudang ? `${mutasiBarang.gudang.kode} - ${mutasiBarang.gudang.name}` : "Belum ditempatkan"}
              </span>
            </p>
            <label className={LABEL}>
              Gudang tujuan
              <select className={FIELD} value={mutasiTujuan} onChange={(e) => setMutasiTujuan(e.target.value)}>
                <option value="">— Di luar gudang (keluarkan) —</option>
                {gudangOptions.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.kode} - {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              Keterangan (opsional)
              <textarea
                className={`${FIELD} h-auto min-h-[80px] py-2.5`}
                placeholder="cth: pindah rak A"
                value={mutasiKeterangan}
                onChange={(e) => setMutasiKeterangan(e.target.value)}
              />
            </label>
          </div>
        </Modal>
      )}

      {showBulkMutasi && (
        <Modal
          eyebrow="Mutasi massal"
          title={`${selectedCount} barang terpilih`}
          onClose={closeAll}
          footer={
            <>
              <button type="button" onClick={closeAll} disabled={busy} className={BTN_GHOST}>
                Batal
              </button>
              <button type="submit" form="bulk-mutasi-form" disabled={busy || selectedCount === 0} className={BTN_PRIMARY}>
                {busy ? "Menyimpan…" : `Catat mutasi ${selectedCount} barang`}
              </button>
            </>
          }
        >
          <form id="bulk-mutasi-form" onSubmit={(e) => void handleBulkMutasi(e)} className="grid gap-3">
            <ErrorBox msg={crudError} />
            <p className="text-sm text-slate-600">
              Semua barang dipindah ke satu tujuan. Asal diambil otomatis dari lokasi kini tiap barang.
              Jika ada satu pun yang gagal, <span className="font-semibold">seluruh mutasi dibatalkan</span>.
            </p>
            <label className={LABEL}>
              Gudang tujuan
              <select className={FIELD} value={bulkTujuan} onChange={(e) => setBulkTujuan(e.target.value)}>
                <option value="">— Di luar gudang (keluarkan semua) —</option>
                {gudangOptions.map((g) => (
                  <option key={g.id} value={String(g.id)}>
                    {g.kode} - {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              Keterangan (opsional)
              <textarea
                className={`${FIELD} h-auto min-h-[80px] py-2.5`}
                placeholder="cth: pindah rak A"
                value={bulkKeterangan}
                onChange={(e) => setBulkKeterangan(e.target.value)}
              />
            </label>
          </form>
        </Modal>
      )}

      {pendingDelete && (
        <Modal
          narrow
          title={pendingDelete.kind === "bulk" ? `Hapus ${selectedCount} barang?` : "Hapus barang?"}
          onClose={closeAll}
          footer={
            <>
              <button type="button" onClick={closeAll} disabled={busy} className={BTN_GHOST}>
                Batal
              </button>
              <button type="button" onClick={() => void handleDelete()} disabled={busy} className={BTN_DANGER}>
                {busy ? "Menghapus…" : "Ya, hapus"}
              </button>
            </>
          }
        >
          <ErrorBox msg={crudError} />
          <p className="text-sm text-slate-600">
            {pendingDelete.kind === "bulk" ? (
              <>
                Yakin hapus <span className="font-semibold text-slate-900">{selectedCount} barang</span> terpilih?
              </>
            ) : (
              <>
                Yakin hapus <span className="font-mono font-semibold text-slate-900">{pendingDelete.barang.kodeBarang}</span>?
              </>
            )}{" "}
            Tindakan ini tidak dapat dibatalkan.
          </p>
        </Modal>
      )}
    </div>
  );
}

export default DaftarBarang;
