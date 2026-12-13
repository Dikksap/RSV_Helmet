import { useState } from "react";
import type { StatusBarang } from "../../../api/barang";
import { DATE_PRESETS, formatDateInput } from "../../../lib/datePresets";

type FilterSectionProps = {
  search: string;
  statusFilter: string;
  variantFilter: string;
  styleFilter: string;
  colorFilter: string;
  sizeFilter: string;
  batchFilter: string;
  batchOptions: { id: number; label: string }[];
  batchError?: string | null;
  tanggalAwal: string;
  tanggalAkhir: string;
  datePreset: string;
  variantOptions: { id: number; nama: string }[];
  styleOptions: { id: number; nama: string }[];
  colorOptions: { id: number; nama: string }[];
  sizeOptions: { id: number; nama: string }[];
  gudangFilter: string;
  gudangOptions: { id: number; nama: string }[];
  statusOptions?: { value: string; label: string; warna: string | null }[];
  tanpaGudang?: boolean;
  onTanpaGudangChange?: (value: boolean) => void;
  currentPage: number;
  totalPages: number;
  hasActiveFilters: boolean;
  hanyaPernahRetur?: boolean;
  onPernahReturChange?: (value: boolean) => void;
  tanpaDus?: boolean;
  onTanpaDusChange?: (value: boolean) => void;
  variantError?: string | null;
  activeFilterChips?: { key: string; label: string; onClear: () => void }[];
  onSearchChange: (value: string) => void;
  onStatusChange: (value: StatusBarang) => void;
  onVariantChange: (value: string) => void;
  onStyleChange: (value: string) => void;
  onColorChange: (value: string) => void;
  onSizeChange: (value: string) => void;
  onBatchChange: (value: string) => void;
  onGudangChange: (value: string) => void;
  onDatePresetChange: (value: string) => void;
  onTanggalAwalChange: (value: string) => void;
  onTanggalAkhirChange: (value: string) => void;
  onResetFilters: () => void;
};

export function FilterSection({
  search,
  statusFilter,
  variantFilter,
  styleFilter,
  colorFilter,
  sizeFilter,
  batchFilter,
  batchOptions,
  batchError,
  tanggalAwal,
  tanggalAkhir,
  datePreset,
  variantOptions,
  styleOptions,
  colorOptions,
  sizeOptions,
  gudangFilter,
  gudangOptions,
  statusOptions = [],
  tanpaGudang,
  onTanpaGudangChange,
  currentPage,
  totalPages,
  hasActiveFilters,
  hanyaPernahRetur,
  onPernahReturChange,
  tanpaDus,
  onTanpaDusChange,
  variantError,
  activeFilterChips,
  onSearchChange,
  onStatusChange,
  onVariantChange,
  onStyleChange,
  onColorChange,
  onSizeChange,
  onBatchChange,
  onGudangChange,
  onDatePresetChange,
  onTanggalAwalChange,
  onTanggalAkhirChange,
  onResetFilters,
}: FilterSectionProps) {
  const [open, setOpen] = useState(false);
  const inputCls = "h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#00A8E8] focus:ring-2 focus:ring-[#00A8E8]/20";
  const labelCls = "flex flex-col gap-1 text-xs font-semibold text-slate-600";
  const activeCount = [search, statusFilter, variantFilter, styleFilter, colorFilter, sizeFilter, batchFilter, gudangFilter, tanggalAwal, tanggalAkhir, hanyaPernahRetur, tanpaDus, tanpaGudang].filter(Boolean).length;

  const handleDatePresetChange = (value: string) => {
    onDatePresetChange(value);
    if (!value) {
      onTanggalAwalChange("");
      onTanggalAkhirChange("");
      return;
    }
    const preset = DATE_PRESETS.find((p) => p.label === value);
    if (preset) {
      const { start, end } = preset.getRange();
      onTanggalAwalChange(formatDateInput(start));
      onTanggalAkhirChange(formatDateInput(end));
    }
  };

  return (
    <section aria-label="Filter barang" className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {/* compact single row: search + filter toggle + meta */}
      <div className="flex items-center gap-2 p-3">
        <div className="relative flex-1">
          <svg className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#6B7280]" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
          <input
            type="search"
            className={`${inputCls} pl-9 pr-9`}
            placeholder="Cari kode barang..."
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Cari kode barang"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Hapus pencarian"
              className="absolute right-1.5 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#6B7280] hover:bg-slate-100 hover:text-[#1F2937]"
            >
              ✕
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]/40 ${open || activeCount > 0 ? "border-[#1E3A5F] bg-[#1E3A5F] text-white" : "border-slate-200 bg-white text-slate-700 hover:border-[#1E3A5F]/40"}`}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" /></svg>
          Filter
          {activeCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[10px] font-bold text-[#1E3A5F]">{activeCount}</span>
          )}
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`}><polyline points="6 9 12 15 18 9" /></svg>
        </button>

        {variantError && (
          <p role="alert" className="flex items-start gap-1.5 px-3 pb-2 text-xs text-[#EF4444] sm:px-4">
            <svg className="mt-0.5 shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
            {variantError}
          </p>
        )}

        <span className="hidden shrink-0 text-[11px] font-medium tabular-nums text-slate-500 sm:inline" title="Halaman saat ini">
          Hal {currentPage}/{totalPages}
        </span>

        {hasActiveFilters && (
          <button type="button" onClick={onResetFilters} className="hidden shrink-0 text-xs font-medium text-[#EF4444] hover:underline sm:inline">
            Reset
          </button>
        )}
      </div>

      {/* chips filter aktif — tetap terlihat walau panel filter dilipat */}
      {activeFilterChips && activeFilterChips.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-100 bg-slate-50/50 px-3 py-2">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Filter aktif</span>
          {activeFilterChips.map((chip) => (
            <span
              key={chip.key}
              className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-white py-0.5 pl-2.5 pr-1 text-[11px] font-medium text-slate-700"
            >
              <span className="truncate" title={chip.label}>
                {chip.label}
              </span>
              <button
                type="button"
                onClick={chip.onClear}
                aria-label={`Hapus filter ${chip.label}`}
                className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[9px] text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8E8]/50"
              >
                ✕
              </button>
            </span>
          ))}
          <button
            type="button"
            onClick={onResetFilters}
            className="ml-auto text-[11px] font-semibold text-slate-500 transition hover:text-[#EF4444] hover:underline"
          >
            Bersihkan semua
          </button>
        </div>
      )}

      {/* collapsible advanced filters — single row on desktop, grid on smaller */}
      {open && (
        <div className="grid gap-3 border-t border-slate-100 bg-slate-50/60 p-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className={labelCls}>
            <span>Status</span>
            <select className={inputCls} value={statusFilter} onChange={(e) => onStatusChange(e.target.value as StatusBarang)}>
              <option value="">Semua Status</option>
              {statusOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>

          <label className={`${labelCls} lg:col-span-1`}>
            <span>Varian</span>
            <select className={`${inputCls} truncate`} value={variantFilter} onChange={(e) => onVariantChange(e.target.value)}>
              <option value="">Semua Varian</option>
              {variantOptions.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>{opt.nama}</option>
              ))}
            </select>
          </label>

          <label className={labelCls}>
            <span>Style</span>
            <select className={`${inputCls} truncate`} value={styleFilter} onChange={(e) => onStyleChange(e.target.value)}>
              <option value="">Semua Style</option>
              {styleOptions.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>{opt.nama}</option>
              ))}
            </select>
          </label>

          <label className={labelCls}>
            <span>Warna</span>
            <select className={`${inputCls} truncate`} value={colorFilter} onChange={(e) => onColorChange(e.target.value)}>
              <option value="">Semua Warna</option>
              {colorOptions.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>{opt.nama}</option>
              ))}
            </select>
          </label>

          <label className={labelCls}>
            <span>Ukuran</span>
            <select className={inputCls} value={sizeFilter} onChange={(e) => onSizeChange(e.target.value)}>
              <option value="">Semua Ukuran</option>
              {sizeOptions.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>{opt.nama}</option>
              ))}
            </select>
          </label>

          <label className={labelCls}>
            <span>Batch</span>
            <select className={inputCls} value={batchFilter} onChange={(e) => onBatchChange(e.target.value)}>
              <option value="">Semua Batch</option>
              <option value="none">Tanpa Batch</option>
              {batchOptions.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>{opt.label}</option>
              ))}
            </select>
            {batchError && <span role="alert" className="font-normal text-[#EF4444]">{batchError}</span>}
          </label>

          <label className={labelCls}>
            <span>Gudang</span>
            <select className={`${inputCls} truncate`} value={gudangFilter} onChange={(e) => onGudangChange(e.target.value)}>
              <option value="">Semua Gudang</option>
              {gudangOptions.map((opt) => (
                <option key={opt.id} value={String(opt.id)}>{opt.nama}</option>
              ))}
            </select>
          </label>

          <label className={labelCls}>
            <span>Periode</span>
            <select className={inputCls} value={datePreset} onChange={(e) => handleDatePresetChange(e.target.value)}>
              <option value="">Pilih periode...</option>
              {DATE_PRESETS.map((preset) => (
                <option key={preset.label} value={preset.label}>{preset.label}</option>
              ))}
            </select>
          </label>

          <label className={labelCls}>
            <span>Tgl Awal</span>
            <input type="date" className={inputCls} value={tanggalAwal} onChange={(e) => { onTanggalAwalChange(e.target.value); onDatePresetChange(""); }} />
          </label>

          <label className={labelCls}>
            <span>Tgl Akhir</span>
            <input type="date" className={inputCls} value={tanggalAkhir} onChange={(e) => { onTanggalAkhirChange(e.target.value); onDatePresetChange(""); }} />
          </label>

          <label className="flex h-10 items-center gap-2 self-end rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(hanyaPernahRetur)}
              onChange={(e) => onPernahReturChange?.(e.target.checked)}
              className="h-4 w-4 accent-[#1E3A5F]"
            />
            Pernah retur
          </label>

          <label className="flex h-10 items-center gap-2 self-end rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(tanpaDus)}
              onChange={(e) => onTanpaDusChange?.(e.target.checked)}
              className="h-4 w-4 accent-[#1E3A5F]"
            />
            Tanpa dus
          </label>

          <label className="flex h-10 items-center gap-2 self-end rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(tanpaGudang)}
              onChange={(e) => onTanpaGudangChange?.(e.target.checked)}
              className="h-4 w-4 accent-[#1E3A5F]"
            />
            Tanpa gudang
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={onResetFilters}
              disabled={!hasActiveFilters}
              className="inline-flex h-10 w-full items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Reset Filter
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
