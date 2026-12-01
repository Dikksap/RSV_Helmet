import { Request, Response } from "express";
import { listBarang } from "../../model/barang/barang.js";
import { MAX_EXPORT_LIMIT, parseBarangListQuery } from "./listQuery.js";

export function escapeCsv(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t]/.test(str)) str = `'${str}`;
  if (/["\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportBarangHandler(req: Request, res: Response) {
  try {
    const format = (typeof req.query.format === "string" ? req.query.format : "json").toLowerCase();
    if (format !== "json" && format !== "csv") {
      return res.status(400).json({ message: "Parameter 'format' harus 'json' atau 'csv'" });
    }

    const parsed = await parseBarangListQuery(req, {
      maxLimit: MAX_EXPORT_LIMIT,
      defaultLimit: MAX_EXPORT_LIMIT,
    });
    if (!parsed.ok) return res.status(parsed.status).json({ message: parsed.message });

    const result = await listBarang({
      ...parsed.filter,
      limit: parsed.filter.limit,
      withGudangGroup: true,
      withRetur: true,
    });

    if (format === "json") {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="barang-export-${Date.now()}.json"`);
      return res.status(200).json(result);
    }

    const headers = [
      "id", "kodeBarang", "status", "tanggal", "variantId", "kodeVariant",
      "product", "style", "color", "size", "batchId", "nomorBatch", "gudang",
      "pernahRetur", "jumlahRetur", "tanggalReturTerakhir",
    ];
    const lines: string[] = [headers.join(",")];
    for (const b of result.data) {
      const v = b.variant;
      const batch = b.batch;
      const gudang = ("gudang" in b ? b.gudang : null) as
        | { kode: string; name: string }
        | null
        | undefined;
      const retur = b as typeof b & {
        pernahRetur?: boolean;
        jumlahRetur?: number;
        tanggalReturTerakhir?: string | null;
      };
      lines.push([
        b.id,
        b.kodeBarang,
        b.status,
        b.tanggal instanceof Date ? b.tanggal.toISOString() : b.tanggal,
        v?.id,
        v?.kodeVariant,
        v?.product?.nama,
        v?.style?.nama,
        v?.color?.nama,
        v?.size?.nama,
        batch?.id,
        batch?.nomorBatch ? `BC${String(batch.nomorBatch).padStart(3, "0")}` : "",
        gudang ? `${gudang.kode} - ${gudang.name}` : "",
        retur.pernahRetur ? "YA" : "",
        retur.jumlahRetur ?? "",
        retur.tanggalReturTerakhir ?? "",
      ].map(escapeCsv).join(","));
    }

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="barang-export-${Date.now()}.csv"`);
    res.status(200).send(`\uFEFF${lines.join("\n")}`);
  } catch (error) {
    res.status(500).json({ message: "Gagal export barang", error });
  }
}
