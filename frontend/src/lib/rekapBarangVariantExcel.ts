import type { BarangRekapVariantRow } from "../api/barang";

type XlsxModule = typeof import("xlsx");

type RekapExcelRow = {
  row: BarangRekapVariantRow;
  total: number;
};

export type RekapExcelGroup = {
  tanggal: string | null;
  item: string;
  rows: RekapExcelRow[];
  total: number;
};

const DANGEROUS = /^[=+\-@]/;

/** Cegah formula injection saat sel dibuka di Excel/LibreOffice. */
const safeText = (value: string) => (DANGEROUS.test(value) ? `'${value}` : value);

function formatTanggal(value: string): string {
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function columnLetter(index: number): string {
  let letter = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letter = String.fromCharCode(((n - 1) % 26) + 65) + letter;
  }
  return letter;
}

export async function downloadRekapBarangVariantExcel(
  groups: RekapExcelGroup[],
  statuses: string[],
  period: string,
  statusLabel: (kode: string) => string,
  filename: string,
): Promise<void> {
  const mod: unknown = await import("xlsx");
  const XLSX = ((mod as { default?: XlsxModule }).default ??
    mod) as XlsxModule;

  const header = [
    "No",
    "Tanggal",
    "Kode Varian",
    "Produk",
    "Item",
    "Size",
    ...statuses.map(statusLabel),
    "Total",
  ];

  const body: Array<Array<string | number | null>> = [];
  let number = 0;
  for (const group of groups) {
    for (const { row, total } of group.rows) {
      number += 1;
      body.push([
        number,
        group.tanggal ? formatTanggal(group.tanggal) : "Tanpa tanggal",
        safeText(row.kodeVariant),
        safeText(row.product),
        safeText(group.item),
        safeText(row.size),
        ...statuses.map((kode) => row.perStatus[kode] ?? 0),
        total,
      ]);
    }
  }

  const totals = statuses.map((kode) =>
    groups.reduce(
      (sum, group) =>
        sum + group.rows.reduce((acc, { row }) => acc + (row.perStatus[kode] ?? 0), 0),
      0,
    ),
  );
  const grandTotal = groups.reduce((sum, group) => sum + group.total, 0);

  const totalRow: Array<string | number | null> = [
    "TOTAL",
    null,
    null,
    null,
    null,
    null,
    ...totals,
    grandTotal,
  ];

  const rows: Array<Array<string | number | null>> = [
    ["REKAP BARANG PER VARIAN"],
    [`Periode: ${period}`],
    [`Status: ${statuses.map(statusLabel).join(", ") || "Semua"}`],
    [],
    header,
    ...body,
    totalRow,
  ];

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws["!cols"] = [
    { wch: 5 },
    { wch: 14 },
    { wch: 16 },
    { wch: 22 },
    { wch: 30 },
    { wch: 8 },
    ...statuses.map(() => ({ wch: 12 })),
    { wch: 12 },
  ];
  ws["!merges"] = [
    { s: { r: rows.length - 1, c: 0 }, e: { r: rows.length - 1, c: 4 } },
  ];

  const headerRow = 5;
  const lastDataRow = headerRow + body.length;
  if (body.length > 0) {
    ws["!autofilter"] = {
      ref: `A${headerRow}:${columnLetter(header.length - 1)}${lastDataRow}`,
    };
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Rekap Varian");
  XLSX.writeFile(wb, filename);
}
