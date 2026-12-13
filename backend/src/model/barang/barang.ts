import prisma from "../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { generateBarangBulk, getGenerateInfo } from "./barang.generate.js";
import {
  VALID_STATUSES,
  bulkUpdateBarangStatus,
  statusScopeFilter,
  updateBarangStatus,
  type StatusBarang,
} from "./barang.status.js";
import {
  createBarang,
  deleteBarang,
  updateBarang,
} from "./barang.crud.js";
import {
  getBarangRekapVariant,
  getBarangRekapVariantPublic,
  getBarangStats,
  getBatchRentangTanggal,
  getFinishgoodPerBulan,
  getStatusSummary,
} from "./barang.stats.js";

export {
  createBarang,
  deleteBarang,
  generateBarangBulk,
  getGenerateInfo,
  VALID_STATUSES,
  bulkUpdateBarangStatus,
  updateBarangStatus,
  updateBarang,
  getBarangRekapVariant,
  getBarangRekapVariantPublic,
  getBarangStats,
  getBatchRentangTanggal,
  getFinishgoodPerBulan,
  getStatusSummary,
};
export type { StatusBarang };
export { isTransitionAllowed, statusScopeFilter } from "./barang.status.js";
export type {
  FinishgoodPerBulanRow,
  FinishgoodPerBulanFilter,
  BatchRentangRow,
  BatchRentangFilter,
} from "./barang.stats.js";

export const barangInclude = {
  variant: {
    include: {
      product: true,
      style: true,
      color: true,
      size: true,
    },
  },
  batch: {
    select: {
      id: true,
      nomorBatch: true,
      totalProduksi: true,
      kapasitas: true,
      status: true,
    },
  },
};

export const barangListInclude = {
  ...barangInclude,
  group: { select: { id: true, nama: true } },
  gudang: { select: { id: true, kode: true, name: true } },
};

export interface ReturInfo {
  pernahRetur: boolean;
  jumlahRetur: number;
  tanggalReturTerakhir: string | null;
}

export interface BarangListFilter {
  page: number;
  limit: number;
  q?: string;
  sort?: BarangSort;
  withGudangGroup?: boolean;
  withRetur?: boolean;
  variantId?: number;
  batchId?: number;
  tanpaBatch?: boolean;
  groupId?: number;
  tanpaDus?: boolean;
  gudangId?: number;
  tanpaGudang?: boolean;
  status?: StatusBarang;
  statusScope?: string[] | null;
  tanggalAwal?: Date;
  tanggalAkhir?: Date;
  pernahRetur?: boolean;
  styleId?: number;
  colorId?: number;
  sizeId?: number;
}

export type BarangSort = "terbaru" | "terlama" | "tanggal_desc" | "tanggal_asc" | "kode_asc" | "kode_desc";

export const BARANG_SORTS: readonly BarangSort[] = [
  "terbaru", "terlama", "tanggal_desc", "tanggal_asc", "kode_asc", "kode_desc",
];

export const BARANG_ORDER_BY: Record<BarangSort, Prisma.BarangOrderByWithRelationInput[]> = {
  terbaru: [{ createdAt: "desc" }, { id: "desc" }],
  terlama: [{ createdAt: "asc" }, { id: "asc" }],
  tanggal_desc: [{ tanggal: "desc" }, { id: "desc" }],
  tanggal_asc: [{ tanggal: "asc" }, { id: "asc" }],
  kode_asc: [{ kodeBarang: "asc" }, { id: "asc" }],
  kode_desc: [{ kodeBarang: "desc" }, { id: "desc" }],
};

export function buildBarangWhere(
  f: Omit<BarangListFilter, "page" | "limit" | "withGudangGroup" | "withRetur">,
): Prisma.BarangWhereInput {
  const where: Prisma.BarangWhereInput = {};
  if (f.q) where.kodeBarang = { contains: f.q };
  if (f.variantId !== undefined) where.variantId = f.variantId;
  if (f.batchId !== undefined) where.batchId = f.batchId;
  else if (f.tanpaBatch) where.batchId = null;
  if (f.groupId !== undefined) where.groupId = f.groupId;
  else if (f.tanpaDus) where.groupId = null;
  if (f.gudangId !== undefined) where.gudangId = f.gudangId;
  else if (f.tanpaGudang) where.gudangId = null;
  const visibleStatus = statusScopeFilter(f.statusScope, f.status);
  if (visibleStatus !== undefined) where.status = visibleStatus;
  if (f.tanggalAwal || f.tanggalAkhir) {
    where.tanggal = {};
    if (f.tanggalAwal) where.tanggal.gte = f.tanggalAwal;
    if (f.tanggalAkhir) where.tanggal.lte = f.tanggalAkhir;
  }
  if (f.pernahRetur) where.riwayat = { some: { status: "RETUR" } };
  if (f.styleId !== undefined || f.colorId !== undefined || f.sizeId !== undefined) {
    where.variant = {
      ...(f.styleId !== undefined ? { styleId: f.styleId } : {}),
      ...(f.colorId !== undefined ? { colorId: f.colorId } : {}),
      ...(f.sizeId !== undefined ? { sizeId: f.sizeId } : {}),
    };
  }
  return where;
}

export async function listBarang(filter: BarangListFilter) {
  const { page, limit, sort = "terbaru", withGudangGroup = false, withRetur = false } = filter;
  const where = buildBarangWhere(filter);

  const [total, dataResult] = await prisma.$transaction([
    prisma.barang.count({ where }),
    prisma.barang.findMany({
      where,
      include: withGudangGroup ? barangListInclude : barangInclude,
      orderBy: BARANG_ORDER_BY[sort],
      ...(limit > 0 ? { skip: (page - 1) * limit, take: limit } : {}),
    }),
  ]);
  let data = dataResult;
  if (withRetur) data = await attachReturInfo(data);

  return {
    data,
    meta: {
      page,
      limit,
      total,
      totalPages: limit > 0 ? Math.max(1, Math.ceil(total / limit)) : 1,
    },
  };
}

export async function getBarangById(id: number) {
  return prisma.barang.findUnique({
    where: { id },
    include: barangInclude,
  });
}

export async function getBarangByKode(kodeBarang: string) {
  return prisma.barang.findUnique({
    where: { kodeBarang },
    include: barangInclude,
  });
}

export async function getReturInfo(
  barangIds: number[],
): Promise<Map<number, ReturInfo>> {
  const info = new Map<number, ReturInfo>();
  if (barangIds.length === 0) return info;

  for (let offset = 0; offset < barangIds.length; offset += 1000) {
    const chunk = barangIds.slice(offset, offset + 1000);
    const rows = await prisma.riwayatBarang.groupBy({
      by: ["barangId"],
      where: { barangId: { in: chunk }, status: "RETUR" },
      _count: { _all: true },
      _max: { tanggal: true },
    });
    for (const row of rows) {
      info.set(row.barangId, {
        pernahRetur: true,
        jumlahRetur: row._count._all,
        tanggalReturTerakhir: row._max.tanggal?.toISOString() ?? null,
      });
    }
  }
  return info;
}

export async function attachReturInfo<T extends { id: number }>(
  rows: T[],
): Promise<(T & ReturInfo)[]> {
  const info = await getReturInfo(rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    ...(info.get(row.id) ?? {
      pernahRetur: false,
      jumlahRetur: 0,
      tanggalReturTerakhir: null,
    }),
  }));
}

export async function findBarangByKodeList(
  kodeList: string[],
): Promise<{ id: number; kodeBarang: string; status: StatusBarang }[]> {
  if (kodeList.length === 0) return [];

  return prisma.barang.findMany({
    where: { kodeBarang: { in: kodeList } },
    select: { id: true, kodeBarang: true, status: true },
  });
}

export async function getRiwayatByBarangId(
  id: number,
  statusScope?: string[] | null,
) {
  const barang = await prisma.barang.findUnique({
    where: { id },
    select: { id: true, kodeBarang: true, status: true },
  });

  if (!barang) return null;

  const riwayat = await prisma.riwayatBarang.findMany({
    where: { barangId: id, status: statusScopeFilter(statusScope) },
    orderBy: { tanggal: "desc" },
  });

  return {
    data: riwayat,
    summary: {
      kodeBarang: barang.kodeBarang,
      currentStatus: barang.status,
      total: riwayat.length,
    },
  };
}

export async function scanBarang(
  kodeBarang: string,
): Promise<NonNullable<Awaited<ReturnType<typeof prisma.barang.findUnique>>>> {
  const barang = await prisma.barang.findUnique({
    where: { kodeBarang },
    include: {
      variant: {
        include: {
          product: true,
          style: true,
          color: true,
          size: true,
        },
      },
      batch: {
        select: {
          id: true,
          nomorBatch: true,
          totalProduksi: true,
          kapasitas: true,
          status: true,
        },
      },
    },
  });

  if (!barang) {
    throw new Error("Barang tidak ditemukan");
  }

  return barang;
}

export async function bulkScanBarang(
  kodeBarangList: string[],
  newStatus: StatusBarang,
  keterangan?: string,
  options: { userId?: number | null } = {},
): Promise<{
  success: Array<Awaited<ReturnType<typeof updateBarangStatus>>>;
  failed: { kodeBarang: string; error: string }[];
}> {
  const uniqueKodeBarang = [...new Set(kodeBarangList)];
  const target = String(newStatus).trim().toUpperCase();
  const duplicates = kodeBarangList.filter(
    (kode, index) => kodeBarangList.indexOf(kode) !== index,
  );

  const results: Array<Awaited<ReturnType<typeof updateBarangStatus>>> = [];
  const failed: { kodeBarang: string; error: string }[] = [];

  for (const kode of uniqueKodeBarang) {
    try {
      const barang = await prisma.barang.findUnique({
        where: { kodeBarang: kode },
        select: { id: true },
      });

      if (!barang) {
        failed.push({ kodeBarang: kode, error: "Barang tidak ditemukan" });
        continue;
      }

      const updated = await updateBarangStatus(barang.id, target, keterangan, options);
      results.push(updated);
    } catch (error) {
      failed.push({
        kodeBarang: kode,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  for (const duplicate of duplicates) {
    failed.push({
      kodeBarang: duplicate,
      error: "Duplicate barcode dalam request",
    });
  }

  return { success: results, failed };
}
