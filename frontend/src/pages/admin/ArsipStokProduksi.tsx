import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  getBarangGroups,
  updateBarangGroup,
  type BarangGroup,
} from "../../api/barangGroup";
import { bulkStatusBarang } from "../../api/barang";
import { getUser, hasPermission } from "../../api/auth";
import { compareDus, DUS_CAPACITY } from "../../lib/dus";
import { useStatusOptions } from "../../lib/useStatusOptions";

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]/50";
const BTN = `inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;
const BTN_GHOST = `${BTN} border border-slate-200 bg-white text-slate-700 hover:bg-slate-50`;
const BTN_PRIMARY = `${BTN} bg-[#1E3A5F] text-white hover:bg-[#162C48]`;
const MINI = `rounded-lg px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${FOCUS}`;
const LABEL = "grid gap-1 text-xs font-semibold text-slate-600";
const FIELD = `h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 ${FOCUS}`;

function Modal({
  eyebrow,
  title,
  onClose,
  children,
  footer,
}: {
  eyebrow?: string;
  title: ReactNode;
  onClose: () => void;
  children?: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1C2E]/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
      >
        <div className="mx-auto mt-2.5 h-1 w-10 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            {eyebrow && <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0088C0]">{eyebrow}</p>}
            <h2 className="truncate text-base font-bold text-slate-900">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 ${FOCUS}`}
          >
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

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);
const lower = (s: string) => s.trim().toLowerCase();

function toast(message: string, type: "success" | "error" = "success") {
  window.dispatchEvent(new CustomEvent("app:toast", { detail: { type, message } }));
}

// Kunci tanggal lokal dus dibuat (createdAt) untuk filter rentang tanggal.
const dayKey = (g: BarangGroup) => {
  const d = new Date(g.createdAt);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

function ArsipStokProduksi() {
  const base = useLocation().pathname.startsWith("/gudang") ? "/gudang" : "/admin";
  const { options: statusOptions } = useStatusOptions();
  const [allGroups, setAllGroups] = useState<BarangGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [restoringId, setRestoringId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkKeterangan, setBulkKeterangan] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [tanggalAwal, setTanggalAwal] = useState("");
  const [tanggalAkhir, setTanggalAkhir] = useState("");
  const selectAllRef = useRef<HTMLInputElement>(null);
  const canUbahStatus = getUser()?.role === "admin" || hasPermission("BARANG_UBAH_STATUS");

  const refresh = useCallback(
    () =>
      getBarangGroups()
        .then(setAllGroups)
        .catch((e) => setError(errMsg(e, "Gagal memuat arsip dus")))
        .finally(() => setIsLoading(false)),
    [],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const arsip = useMemo(() => allGroups.filter((g) => g.isArsip), [allGroups]);
  const active = useMemo(() => allGroups.filter((g) => !g.isArsip), [allGroups]);
  const activeNames = useMemo(() => new Set(active.map((g) => lower(g.nama))), [active]);

  const selectedGroups = useMemo(() => arsip.filter((g) => selected.has(g.id)), [arsip, selected]);
  const totalBarang = arsip.reduce((a, g) => a + g._count.barang, 0);

  // Filter daftar arsip: kata kunci (nama dus / kode barang) + rentang tanggal dus dibuat.
  const hasFilter = search.trim() !== "" || tanggalAwal !== "" || tanggalAkhir !== "";
  const filtered = useMemo(() => {
    const q = lower(search);
    return arsip
      .filter((g) => {
        const key = dayKey(g);
        if (tanggalAwal && key < tanggalAwal) return false;
        if (tanggalAkhir && key > tanggalAkhir) return false;
        if (!q) return true;
        return lower(g.nama).includes(q) || (g.barang ?? []).some((b) => lower(b.kodeBarang).includes(q));
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || compareDus(a, b));
  }, [arsip, search, tanggalAwal, tanggalAkhir]);

  const visibleIds = useMemo(() => filtered.map((g) => g.id), [filtered]);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someVisibleSelected = !allVisibleSelected && visibleIds.some((id) => selected.has(id));
  const hiddenSelectedCount = useMemo(
    () => selectedGroups.filter((g) => !visibleIds.includes(g.id)).length,
    [selectedGroups, visibleIds],
  );

  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = someVisibleSelected;
  }, [someVisibleSelected]);

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) visibleIds.forEach((id) => next.delete(id));
      else visibleIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const resetFilters = () => {
    setSearch("");
    setTanggalAwal("");
    setTanggalAkhir("");
  };

  // Target ubah status: seluruh barang di dalam dus terpilih.
  const selectedItems = useMemo(
    () => selectedGroups.flatMap((g) => g.barang ?? []),
    [selectedGroups],
  );
  const affectedItems = useMemo(
    () => (bulkStatus ? selectedItems.filter((b) => b.status !== bulkStatus) : []),
    [selectedItems, bulkStatus],
  );
  const skippedItems = selectedItems.length - affectedItems.length;
  const dusTanpaBarang = useMemo(() => selectedGroups.filter((g) => !g.barang), [selectedGroups]);
  const statusLabel = (kode: string) => statusOptions.find((o) => o.value === kode)?.label ?? kode;

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const restore = async (targets: BarangGroup[]) => {
    let busyId: number | null = null;
    if (targets.length === 1) {
      busyId = targets[0].id;
      setRestoringId(busyId);
    } else {
      setBulkBusy(true);
    }
    let ok = 0;
    let firstError = "";
    for (const g of targets) {
      try {
        await updateBarangGroup(g.id, { isArsip: false });
        ok++;
      } catch (e) {
        firstError ||= errMsg(e, "Gagal");
      }
    }
    if (busyId !== null) setRestoringId(null);
    else setBulkBusy(false);
    setSelected(new Set());
    await refresh();
    if (ok === targets.length) toast(`${ok} dus dipulihkan`);
    else toast(`${ok} dipulihkan, ${targets.length - ok} gagal. ${firstError}`, "error");
  };

  const restoreOne = (g: BarangGroup) => {
    const clash = activeNames.has(lower(g.nama));
    const clashNote = clash ? `\n\nSudah ada dus aktif bernama "${g.nama}".` : "";
    if (window.confirm(`Pulihkan "${g.nama}"?${clashNote}`)) void restore([g]);
  };

  const restoreSelected = async () => {
    const clashes = selectedGroups.filter((g) => activeNames.has(lower(g.nama))).map((g) => g.nama);
    const clashNote = clashes.length > 0 ? `\n\n${clashes.length} dus punya nama sama dengan dus aktif: ${clashes.join(", ")}.` : "";
    if (window.confirm(`Pulihkan ${selectedGroups.length} dus yang dipilih?${clashNote}`)) await restore(selectedGroups);
  };

  const openStatusModal = () => {
    setBulkStatus("");
    setBulkKeterangan("");
    setStatusError(null);
    setStatusModalOpen(true);
  };

  const closeStatusModal = () => {
    if (statusBusy) return;
    setStatusModalOpen(false);
    setBulkStatus("");
    setBulkKeterangan("");
    setStatusError(null);
  };

  const submitBulkStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!bulkStatus || affectedItems.length === 0) return;
    const keterangan = bulkKeterangan.trim() || undefined;
    const items = affectedItems.map((b) => ({ id: b.id, status: bulkStatus, keterangan }));
    setStatusBusy(true);
    setStatusError(null);
    const failed: { id: number; error: string }[] = [];
    try {
      for (let i = 0; i < items.length; i += 500) {
        const res = await bulkStatusBarang(items.slice(i, i + 500));
        failed.push(...res.failed);
      }
    } catch (e) {
      setStatusError(errMsg(e, "Gagal mengubah status barang"));
      setStatusBusy(false);
      return;
    }
    await refresh();
    setStatusBusy(false);
    const ok = items.length - failed.length;
    if (failed.length === 0) {
      setStatusModalOpen(false);
      setBulkStatus("");
      setBulkKeterangan("");
      setSelected(new Set());
      toast(`${ok} barang diubah ke ${statusLabel(bulkStatus)}`);
    } else {
      setStatusError(`${ok} berhasil, ${failed.length} gagal. Contoh: ${failed[0]?.error ?? "tidak diketahui"}`);
      toast(`${ok} berhasil, ${failed.length} gagal`, "error");
    }
  };

  const statusBadge = (kode: string) => {
    const warna = statusOptions.find((o) => o.value === kode)?.warna;
    return (
      <span
        className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${warna ? "text-white" : "bg-slate-100 text-slate-600"}`}
        style={warna ? { backgroundColor: warna } : undefined}
      >
        {statusOptions.find((o) => o.value === kode)?.label ?? kode}
      </span>
    );
  };

  return (
    <div className="w-full space-y-5">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link to={`${base}/stok-produksi`} className={`text-xs font-semibold uppercase tracking-[0.1em] text-[#0088C0] hover:underline ${FOCUS}`}>
            ‹ Stok Produksi
          </Link>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Arsip Stok Produksi</h2>
          <p className="mt-1 text-sm text-slate-500">Filter dus arsip berdasarkan kata kunci dan tanggal dus dibuat.</p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-3">
        {[
          { label: "Dus diarsip", value: arsip.length },
          { label: "Barang di dalam", value: totalBarang },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <p className="text-xs font-medium text-slate-500">{s.label}</p>
            <p className="mt-0.5 text-xl font-bold tabular-nums text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      {error ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-[#EF4444]">
          {error}
          <button type="button" onClick={() => void refresh()} className={BTN_GHOST} disabled={bulkBusy}>
            Coba lagi
          </button>
        </div>
      ) : isLoading ? (
        <div className="h-40 animate-pulse rounded-2xl bg-white" />
      ) : arsip.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 py-14 text-center">
          <p className="font-semibold text-slate-700">Arsip kosong</p>
          <p className="mt-1 text-sm text-slate-500">Dus yang diarsip akan muncul di sini.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
            <label className={`${LABEL} min-w-[180px] flex-1`}>
              Cari dus / kode barang
              <input
                type="search"
                className={FIELD}
                placeholder="cth: DUS 12 / HLM-..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className={`${LABEL} w-36`}>
              Dibuat dari
              <input
                type="date"
                className={FIELD}
                value={tanggalAwal}
                max={tanggalAkhir || undefined}
                onChange={(e) => setTanggalAwal(e.target.value)}
              />
            </label>
            <label className={`${LABEL} w-36`}>
              s.d. tanggal
              <input
                type="date"
                className={FIELD}
                value={tanggalAkhir}
                min={tanggalAwal || undefined}
                onChange={(e) => setTanggalAkhir(e.target.value)}
              />
            </label>
            <button type="button" onClick={resetFilters} disabled={!hasFilter} className={`${BTN_GHOST} h-10`}>
              Reset
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-sm font-semibold text-slate-600">
              <input
                ref={selectAllRef}
                type="checkbox"
                checked={allVisibleSelected}
                onChange={toggleAll}
                className="h-4 w-4 accent-[#1E3A5F]"
              />
              Pilih semua yang tampil ({filtered.length} dus)
            </label>
            <span className="text-xs text-slate-400">
              {filtered.reduce((s, g) => s + g._count.barang, 0)} barang
            </span>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 py-10 text-center">
              <p className="font-semibold text-slate-700">Tidak ada dus yang cocok</p>
              <p className="mt-1 text-sm text-slate-500">Ubah kata kunci atau rentang tanggal dus dibuat.</p>
              <button type="button" onClick={resetFilters} className={`${BTN_GHOST} mt-3`}>
                Reset filter
              </button>
            </div>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((g) => (
                <li key={g.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                  <input
                    type="checkbox"
                    checked={selected.has(g.id)}
                    onChange={() => toggle(g.id)}
                    aria-label={`Pilih arsip ${g.nama}`}
                    className="h-4 w-4 shrink-0 accent-[#1E3A5F]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-700">{g.nama}</p>
                    <p className="text-[11px] text-slate-400">
                      {g._count.barang}/{DUS_CAPACITY} barang · dibuat {formatDate(g.createdAt)}
                    </p>
                    <p className="mt-0.5 flex flex-wrap gap-1">
                      {g.barang?.slice(0, 4).map((b) => <span key={b.id}>{statusBadge(b.status)}</span>)}
                    </p>
                  </div>
                  <button type="button" disabled={restoringId === g.id} onClick={() => restoreOne(g)} className={`${MINI} text-emerald-700 hover:bg-emerald-50`}>
                    {restoringId === g.id ? "…" : "Pulihkan"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {selectedGroups.length > 0 && (
        <div className="sticky bottom-4 z-20 flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-lg backdrop-blur">
          <span className="text-sm text-slate-600">
            {selectedGroups.length} dipilih{hiddenSelectedCount > 0 ? ` (${hiddenSelectedCount} di luar filter)` : ""}
          </span>
          <button type="button" onClick={() => setSelected(new Set())} className={`${BTN_GHOST} h-9`} disabled={bulkBusy || statusBusy}>
            Batal
          </button>
          {canUbahStatus && (
            <button type="button" onClick={openStatusModal} disabled={bulkBusy || statusBusy} className={`${BTN_PRIMARY} h-9`}>
              Ubah status
            </button>
          )}
          <button type="button" onClick={() => void restoreSelected()} disabled={bulkBusy || statusBusy} className={`${BTN} h-9 bg-[#10B981] text-white hover:bg-[#059669]`}>
            {bulkBusy ? "Memulihkan…" : "Pulihkan yang dipilih"}
          </button>
        </div>
      )}

      {statusModalOpen && (
        <Modal
          eyebrow="Ubah status massal"
          title={`${selectedGroups.length} dus · ${selectedItems.length} barang`}
          onClose={closeStatusModal}
          footer={
            <>
              <button type="button" onClick={closeStatusModal} disabled={statusBusy} className={BTN_GHOST}>
                Batal
              </button>
              <button
                type="submit"
                form="bulk-status-form"
                disabled={!bulkStatus || affectedItems.length === 0 || statusBusy}
                className={BTN_PRIMARY}
              >
                {statusBusy ? "Menyimpan…" : `Ubah ${affectedItems.length} barang`}
              </button>
            </>
          }
        >
          <form id="bulk-status-form" onSubmit={(e) => void submitBulkStatus(e)} className="grid gap-3">
            {statusError && (
              <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-[#EF4444]">
                {statusError}
              </p>
            )}
            <label className={LABEL}>
              Status baru
              <select
                className={FIELD}
                value={bulkStatus}
                onChange={(e) => {
                  setBulkStatus(e.target.value);
                  setStatusError(null);
                }}
              >
                <option value="">— Pilih status —</option>
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className={LABEL}>
              Keterangan (opsional)
              <textarea
                className={`${FIELD} h-auto min-h-[80px] py-2.5`}
                placeholder="cth: koreksi status hasil audit"
                value={bulkKeterangan}
                onChange={(e) => setBulkKeterangan(e.target.value)}
              />
            </label>
            <p className="text-xs text-slate-500">
              {bulkStatus
                ? `${affectedItems.length} barang akan diubah${skippedItems > 0 ? `, ${skippedItems} sudah berstatus ini dan dilewati.` : "."}`
                : "Pilih status tujuan untuk melihat jumlah barang yang berubah."}
            </p>
            {dusTanpaBarang.length > 0 && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Isi dus berikut belum termuat sehingga tidak diubah: {dusTanpaBarang.map((g) => g.nama).join(", ")}
              </p>
            )}
          </form>
        </Modal>
      )}
    </div>
  );
}

export default ArsipStokProduksi;
