import type { Request } from "express";
import type { BarangListFilter, BarangSort } from "../../model/barang/barang.js";
import { BARANG_SORTS } from "../../model/barang/barang.js";
import { barangScope, getValidStatusList, isStatusInView, isValidStatus, statusDeniedMessage } from "./helpers.js";

export const MAX_LIST_LIMIT = 200;
export const MAX_EXPORT_LIMIT = 10_000;

export type ParsedListQuery =
  | { ok: true; filter: BarangListFilter; capped: boolean }
  | { ok: false; status: number; message: string };

export function toStartOfDay(d: Date): Date {
  const c = new Date(d);
  c.setUTCHours(0, 0, 0, 0);
  return c;
}

export function toEndOfDay(d: Date): Date {
  const c = new Date(d);
  c.setUTCHours(23, 59, 59, 999);
  return c;
}

function parseDate(value: unknown, endOfDay: boolean): Date | null {
  if (typeof value !== "string" || value.trim() === "") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return endOfDay ? toEndOfDay(d) : toStartOfDay(d);
}

function parseBool(value: unknown): boolean | undefined {
  if (value === true) return true;
  if (typeof value !== "string") return undefined;
  const v = value.trim().toLowerCase();
  return v === "true" || v === "1" ? true : undefined;
}

function parseNumber(value: unknown, name: string): { ok: true; value?: number } | { ok: false; message: string } {
  if (value === undefined || value === "") return { ok: true, value: undefined };
  if (typeof value !== "string" && typeof value !== "number") return { ok: false, message: `Parameter '${name}' harus angka` };
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return { ok: false, message: `Parameter '${name}' harus angka` };
  return { ok: true, value: parsed };
}

export async function parseBarangListQuery(
  req: Request,
  opts: { maxLimit: number; defaultLimit: number },
): Promise<ParsedListQuery> {
  const rawLimit = typeof req.query.limit === "string" ? req.query.limit : undefined;
  const capped = rawLimit === "all" || rawLimit === "0";
  let limit = opts.defaultLimit;
  if (rawLimit !== undefined && !capped) {
    const parsed = Number(rawLimit);
    limit = Number.isFinite(parsed) ? Math.min(opts.maxLimit, Math.max(1, parsed)) : opts.defaultLimit;
  } else if (capped) {
    limit = opts.maxLimit;
  }

  const page = Math.max(1, Number(req.query.page) || 1);
  const filter: BarangListFilter = {
    page,
    limit,
    statusScope: barangScope(req),
  };

  if (typeof req.query.q === "string") {
    const q = req.query.q.trim();
    if (q) filter.q = q.slice(0, 100);
  }

  if (req.query.sort !== undefined) {
    const sort = String(req.query.sort);
    if (!BARANG_SORTS.includes(sort as BarangSort)) {
      return { ok: false, status: 400, message: "Parameter 'sort' tidak valid. Pilihan: terbaru, terlama, tanggal_desc, tanggal_asc, kode_asc, kode_desc" };
    }
    filter.sort = sort as BarangSort;
  }

  for (const [key, param] of [
    ["variantId", "variantId"],
    ["batchId", "batchId"],
    ["groupId", "groupId"],
    ["gudangId", "gudangId"],
    ["styleId", "styleId"],
    ["colorId", "colorId"],
    ["sizeId", "sizeId"],
  ] as const) {
    const result = parseNumber(req.query[key], param);
    if (!result.ok) return { ok: false, status: 400, message: result.message };
    if (result.value !== undefined) (filter as unknown as Record<string, number | undefined>)[key] = result.value;
  }

  if (req.query.status !== undefined) {
    const status = String(req.query.status);
    if (!(await isValidStatus(status))) {
      return { ok: false, status: 400, message: `Parameter 'status' tidak valid. Status aktif: ${await getValidStatusList()}` };
    }
    if (!isStatusInView(filter.statusScope ?? null, status)) {
      return { ok: false, status: 403, message: statusDeniedMessage(status) };
    }
    filter.status = status as BarangListFilter["status"];
  }

  const tanggal = typeof req.query.tanggal === "string" ? req.query.tanggal : undefined;
  if (tanggal && req.query.tanggalAwal === undefined && req.query.tanggalAkhir === undefined) {
    const awal = parseDate(tanggal, false);
    const akhir = parseDate(tanggal, true);
    if (!awal || !akhir) return { ok: false, status: 400, message: "Parameter 'tanggal' harus tanggal valid (YYYY-MM-DD)" };
    filter.tanggalAwal = awal;
    filter.tanggalAkhir = akhir;
  } else {
    if (req.query.tanggalAwal !== undefined) {
      const awal = parseDate(req.query.tanggalAwal, false);
      if (!awal) return { ok: false, status: 400, message: "Parameter 'tanggalAwal' harus tanggal valid (YYYY-MM-DD)" };
      filter.tanggalAwal = awal;
    }
    if (req.query.tanggalAkhir !== undefined) {
      const akhir = parseDate(req.query.tanggalAkhir, true);
      if (!akhir) return { ok: false, status: 400, message: "Parameter 'tanggalAkhir' harus tanggal valid (YYYY-MM-DD)" };
      filter.tanggalAkhir = akhir;
    }
  }
  if (filter.tanggalAwal && filter.tanggalAkhir && filter.tanggalAwal.getTime() > filter.tanggalAkhir.getTime()) {
    return { ok: false, status: 400, message: "Parameter 'tanggalAwal' tidak boleh lebih besar dari 'tanggalAkhir'" };
  }

  filter.pernahRetur = parseBool(req.query.pernahRetur);
  filter.tanpaBatch = parseBool(req.query.tanpaBatch);
  filter.tanpaDus = filter.groupId === undefined ? parseBool(req.query.tanpaDus) : undefined;
  filter.tanpaGudang = filter.gudangId === undefined ? parseBool(req.query.tanpaGudang) : undefined;
  return { ok: true, filter, capped };
}
