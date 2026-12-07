import hangtagCss from "../components/public/Hangtag/hangtag.css?raw";

export interface PrinterInfo {
  name: string;
  displayName?: string;
  isDefault?: boolean;
  description?: string;
  status?: number;
}

export interface SilentPrintPayload {
  html: string;
  printerName?: string | null;
  copies?: number;
  pageSize?: string | { width: number; height: number };
  landscape?: boolean;
}

export interface SilentPrintResult {
  status: "success" | "error";
  message: string;
}

const PRINTER_STORAGE_KEY = "defaultPrinter";

const MICRONS_PER_MM = 1000;

export type LabelSize =
  | "33x15mm"
  | "50x50mm"
  | "58x58mm"
  | "100x75mm"
  | "100x100mm"
  | "100x140mm"
  | "100x200mm"
  | "4x6inch"
  | "custom";

export interface CustomLabelMm {
  width: number;
  height: number;
}

export const labelSizeMm: Record<LabelSize, { width: number; height: number }> =
  {
    "33x15mm": { width: 33, height: 15 },
    "50x50mm": { width: 50, height: 50 },
    "58x58mm": { width: 58, height: 58 },
    "100x75mm": { width: 100, height: 75 },
    "100x100mm": { width: 100, height: 100 },
    "100x140mm": { width: 100, height: 140 },
    "100x200mm": { width: 100, height: 200 },
    "4x6inch": { width: 101.6, height: 152.4 },
    custom: { width: 80, height: 80 },
  };

// Label pilihan ukuran untuk dropdown — satu sumber untuk CetakLabel & modal scan.
export const LABEL_SIZE_OPTIONS: [LabelSize, string][] = [
  ["100x75mm", "100 × 75 mm (Hangtag)"],
  ["50x50mm", "50 × 50 mm (Sticker)"],
  ["33x15mm", "33 × 15 mm (Kecil)"],
  ["58x58mm", "58 × 58 mm (Thermal)"],
  ["100x100mm", "100 × 100 mm"],
  ["100x140mm", "100 × 140 mm"],
  ["100x200mm", "100 × 200 mm"],
  ["4x6inch", "4 × 6 inch"],
  ["custom", "Custom…"],
];

// Satu-satunya sumber ukuran. Turunan dihitung, bukan ditulis ulang,
// supaya tambah/ubah ukuran tidak bisa drift antar tabel.
function mapSizes<T>(fn: (mm: { width: number; height: number }) => T): Record<LabelSize, T> {
  return Object.fromEntries(
    (Object.keys(labelSizeMm) as LabelSize[]).map((k) => [k, fn(labelSizeMm[k])]),
  ) as Record<LabelSize, T>;
}

export const labelSizeMicrons: Record<
  LabelSize,
  { width: number; height: number }
> = mapSizes((m) => ({
  width: Math.round(m.width * MICRONS_PER_MM),
  height: Math.round(m.height * MICRONS_PER_MM),
}));

export const labelSizeConfig: Record<LabelSize, { page: string }> = mapSizes((m) => ({
  page: `${m.width}mm ${m.height}mm`,
}));

export function sanitizeCustomMm(custom?: CustomLabelMm): CustomLabelMm {
  const width = Number(custom?.width);
  const height = Number(custom?.height);
  return {
    width: Number.isFinite(width) ? Math.min(500, Math.max(10, width)) : 80,
    height: Number.isFinite(height) ? Math.min(500, Math.max(10, height)) : 80,
  };
}

export function resolveLabelMm(
  size: LabelSize,
  custom?: CustomLabelMm,
): { width: number; height: number } {
  if (size === "custom") return sanitizeCustomMm(custom);
  return labelSizeMm[size];
}

export function resolveLabelMicrons(
  size: LabelSize,
  custom?: CustomLabelMm,
): { width: number; height: number } {
  if (size === "custom") {
    const mm = sanitizeCustomMm(custom);
    return { width: mm.width * MICRONS_PER_MM, height: mm.height * MICRONS_PER_MM };
  }
  return labelSizeMicrons[size];
}

export function resolveLabelPage(size: LabelSize, custom?: CustomLabelMm): string {
  if (size === "custom") {
    const mm = sanitizeCustomMm(custom);
    return `${mm.width}mm ${mm.height}mm`;
  }
  return labelSizeConfig[size].page;
}
export function isInElectron(): boolean {
  return typeof window !== "undefined" && window.electron?.isElectron === true;
}

export async function fetchPrinters(): Promise<PrinterInfo[]> {
  if (!isInElectron() || !window.electron) {
    return [];
  }
  return window.electron.getPrinters();
}

export function saveDefaultPrinter(name: string): void {
  if (name) {
    localStorage.setItem(PRINTER_STORAGE_KEY, name);
  } else {
    localStorage.removeItem(PRINTER_STORAGE_KEY);
  }
}

export function loadDefaultPrinter(): string {
  return localStorage.getItem(PRINTER_STORAGE_KEY) ?? "";
}

export interface HangtagPrintRequest {
  hangtagHtmls: string[];
  size: LabelSize;
  customMm?: CustomLabelMm;
  // undefined = pakai printer tersimpan; null/"" = printer default OS.
  printerName?: string | null;
  copies?: number;
}

export function buildHangtagPrintHtml(request: HangtagPrintRequest): string {
  const microns = resolveLabelMicrons(request.size, request.customMm);
  const page = resolveLabelPage(request.size, request.customMm);
  const widthMm = microns.width / MICRONS_PER_MM;
  const heightMm = microns.height / MICRONS_PER_MM;
  const scale = Math.min(widthMm / 100, heightMm / 75);
  const fit = (html: string) =>
    `<div class="print-sheet"><div class="hangtag-fit" style="width: ${(100 * scale).toFixed(4)}mm; height: ${(75 * scale).toFixed(4)}mm;"><div class="hangtag-fit-inner" style="transform: scale(${scale});">${html}</div></div></div>`;
  const sheets = request.hangtagHtmls.map(fit).join("");

  return [
    "<!doctype html>",
    '<html><head><meta charset="utf-8" /><style>',
    `@page { size: ${page}; page-orientation: portrait; margin: 0; }`,
    "* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }",
    "html, body { margin: 0; padding: 0; width: 100%; background: #ffffff; }",
    `.print-sheet { width: ${widthMm}mm; height: ${heightMm}mm; display: flex; align-items: center; justify-content: center; overflow: hidden; break-after: page; page-break-after: always; }`,
    ".print-sheet:last-child { break-after: auto; page-break-after: auto; }",
    hangtagCss,
    "</style></head>",
    `<body>${sheets}</body></html>`,
  ].join("");
}

export async function printHangtagSilently(
  request: HangtagPrintRequest,
): Promise<SilentPrintResult> {
  if (!window.electron) {
    throw new Error("Silent print hanya tersedia di aplikasi Electron.");
  }

  const html = buildHangtagPrintHtml(request);

  const savedPrinter = loadDefaultPrinter();
  // null/"" eksplisit = default OS, jangan jatuh ke nama tersimpan yang basi.
  const printerName = request.printerName === undefined ? savedPrinter : request.printerName;

  return window.electron.printSilent({
    html,
    printerName: printerName || null,
    copies: request.copies ?? 1,
    pageSize: resolveLabelMicrons(request.size, request.customMm),
    landscape: false,
  });
}

export interface AssetLabelRow {
  kode: string;
  nama: string;
}

const A4_MICRONS = { width: 210 * MICRONS_PER_MM, height: 297 * MICRONS_PER_MM };

function escapeAssetHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => (({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }) as Record<string, string>)[c]);
}

export function buildAssetPrintHtml(rows: AssetLabelRow[]): string {
  const cards = rows
    .map(
      (r) =>
        `<div class="asset-box"><div class="asset-kode">${escapeAssetHtml(r.kode)}</div><div class="asset-nama">${escapeAssetHtml(r.nama)}</div></div>`,
    )
    .join("");
  return [
    "<!doctype html>",
    '<html><head><meta charset="utf-8" /><style>',
    "@page { size: A4; margin: 10mm; }",
    "* { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }",
    "html, body { margin: 0; padding: 0; background: #ffffff; font-family: Inter, Arial, sans-serif; }",
    ".asset-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; width: 100%; }",
    ".asset-box { border: 1.5px solid #000; padding: 14px; break-inside: avoid; page-break-inside: avoid; }",
    ".asset-kode { font-weight: 800; font-size: 20px; line-height: 1.2; color: #000; margin-bottom: 4px; word-break: break-all; }",
    ".asset-nama { font-size: 13px; font-weight: 500; color: #1f2937; word-break: break-word; }",
    "</style></head>",
    `<body><div class="asset-grid">${cards}</div></body></html>`,
  ].join("");
}

export async function printAssetSilently(
  rows: AssetLabelRow[],
  printerName?: string,
): Promise<SilentPrintResult> {
  if (!window.electron) {
    throw new Error("Silent print hanya tersedia di aplikasi Electron.");
  }
  const savedPrinter = loadDefaultPrinter();
  return window.electron.printSilent({
    html: buildAssetPrintHtml(rows),
    printerName: printerName ?? savedPrinter ?? null,
    copies: 1,
    pageSize: A4_MICRONS,
    landscape: false,
  });
}
