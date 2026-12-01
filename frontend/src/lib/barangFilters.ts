import type { BarangListParams, BarangSort } from "../api/barang";
import { DATE_PRESETS, getPresetRange } from "./datePresets";

export type BarangFilterState = {
  q: string; status: string;
  variantId: string; styleId: string; colorId: string; sizeId: string;
  groupId: string; batchId: string; gudangId: string;
  tanggalAwal: string; tanggalAkhir: string; datePreset: string;
  pernahRetur: boolean; tanpaDus: boolean; tanpaGudang: boolean;
  sort: BarangSort; page: number; pageSize: number;
};

export const BARANG_PAGE_SIZES = [20, 50, 100, 200] as const;
export const BARANG_SORT_OPTIONS: { value: BarangSort; label: string }[] = [
  { value: "terbaru", label: "Terbaru" },
  { value: "terlama", label: "Terlama" },
  { value: "tanggal_desc", label: "Tanggal ↓" },
  { value: "tanggal_asc", label: "Tanggal ↑" },
  { value: "kode_asc", label: "Kode A-Z" },
  { value: "kode_desc", label: "Kode Z-A" },
];

export const EMPTY_BARANG_FILTERS: BarangFilterState = {
  q: "", status: "", variantId: "", styleId: "", colorId: "", sizeId: "",
  groupId: "", batchId: "", gudangId: "", tanggalAwal: "", tanggalAkhir: "",
  datePreset: "", pernahRetur: false, tanpaDus: false, tanpaGudang: false,
  sort: "terbaru", page: 1, pageSize: 20,
};

export function patchFilters(s: BarangFilterState, p: Partial<BarangFilterState>): BarangFilterState {
  let next = { ...s, ...p };
  if (!("page" in p) && !("pageSize" in p)) next.page = 1;
  if (p.gudangId) next.tanpaGudang = false;
  if (p.tanpaGudang === true) next.gudangId = "";
  if (p.groupId) next.tanpaDus = false;
  if (p.tanpaDus === true) next.groupId = "";
  if (p.datePreset !== undefined) {
    if (p.datePreset === "") {
      next.tanggalAwal = "";
      next.tanggalAkhir = "";
    } else if (DATE_PRESETS.some((x) => x.label === p.datePreset)) {
      const range = getPresetRange(p.datePreset);
      if (range) {
        next.tanggalAwal = range.start;
        next.tanggalAkhir = range.end;
      }
    }
  }
  if ("tanggalAwal" in p || "tanggalAkhir" in p) next.datePreset = "";
  return next;
}

export function toListParams(s: BarangFilterState, opts?: { q?: string }): BarangListParams {
  const num = (v: string) => v ? Number(v) : undefined;
  return {
    page: s.page, limit: s.pageSize, q: (opts?.q ?? s.q).trim() || undefined,
    sort: s.sort, status: s.status || undefined, variantId: num(s.variantId),
    batchId: num(s.batchId), groupId: num(s.groupId), gudangId: num(s.gudangId),
    styleId: num(s.styleId), colorId: num(s.colorId), sizeId: num(s.sizeId),
    tanggalAwal: s.tanggalAwal || undefined, tanggalAkhir: s.tanggalAkhir || undefined,
    pernahRetur: s.pernahRetur || undefined, tanpaDus: s.tanpaDus || undefined,
    tanpaGudang: s.tanpaGudang || undefined,
  };
}

export function activeFilterCount(s: BarangFilterState): number {
  return [
    s.q, s.status, s.variantId, s.styleId, s.colorId, s.sizeId, s.groupId, s.batchId,
    s.gudangId, s.tanggalAwal, s.tanggalAkhir, s.pernahRetur, s.tanpaDus,
    s.tanpaGudang, s.sort !== "terbaru",
  ].filter(Boolean).length;
}

export type FilterLookups = Record<string, string>;
export function describeFilters(s: BarangFilterState, l: FilterLookups): { key: string; label: string; patch: Partial<BarangFilterState> }[] {
  const chips: { key: string; label: string; patch: Partial<BarangFilterState> }[] = [];
  const add = (key: string, label: string, patch: Partial<BarangFilterState>) => chips.push({ key, label, patch });
  if (s.q) add("q", `Cari: ${s.q}`, { q: "" });
  if (s.status) add("status", `Status: ${l[s.status] ?? s.status}`, { status: "" });
  if (s.variantId) add("variantId", `Varian: ${l.variantId ?? s.variantId}`, { variantId: "" });
  if (s.groupId) add("groupId", `Dus: ${l[s.groupId] ?? s.groupId}`, { groupId: "" });
  if (s.batchId) add("batchId", `Batch: ${l.batchId ?? s.batchId}`, { batchId: "" });
  if (s.gudangId) add("gudangId", `Gudang: ${l[s.gudangId] ?? s.gudangId}`, { gudangId: "" });
  if (s.styleId) add("styleId", `Style: ${l[s.styleId] ?? s.styleId}`, { styleId: "" });
  if (s.colorId) add("colorId", `Warna: ${l[s.colorId] ?? s.colorId}`, { colorId: "" });
  if (s.sizeId) add("sizeId", `Ukuran: ${l[s.sizeId] ?? s.sizeId}`, { sizeId: "" });
  if (s.tanggalAwal || s.tanggalAkhir) add("tanggal", `Periode: ${s.tanggalAwal}–${s.tanggalAkhir}`, { tanggalAwal: "", tanggalAkhir: "", datePreset: "" });
  if (s.pernahRetur) add("pernahRetur", "Pernah retur", { pernahRetur: false });
  if (s.tanpaDus) add("tanpaDus", "Tanpa dus", { tanpaDus: false });
  if (s.tanpaGudang) add("tanpaGudang", "Tanpa gudang", { tanpaGudang: false });
  if (s.sort !== "terbaru") add("sort", `Sort: ${s.sort}`, { sort: "terbaru" });
  return chips;
}
