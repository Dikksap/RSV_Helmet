import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useReactToPrint } from "react-to-print";
import { getScanBarang, type BarangVariant } from "../../../api/barang";
import { getProducts, type Product } from "../../../api/products";
import { Hangtag, HangtagFit } from "../Hangtag/Hangtag";
import { getManufactureBarcode } from "../../../lib/manufactureBarcode";
import { beep } from "../../../lib/beep";
import {
  LABEL_SIZE_OPTIONS,
  fetchPrinters,
  isInElectron,
  loadDefaultPrinter,
  printHangtagSilently,
  resolveLabelMm,
  resolveLabelPage,
  sanitizeCustomMm,
  saveDefaultPrinter,
  type CustomLabelMm,
  type LabelSize,
  type PrinterInfo,
} from "../../../lib/print";

export type ScanLabelItem = {
  kode: string;
  variant: BarangVariant;
};

type SizeOption = { id: number; nama: string };
type Status = { type: "success" | "error"; msg: string };

// ponytail: 50 label/job — window Electron + IPC per job, bukan per label.
const PRINT_CHUNK = 50;
const MAX_COPIES = 20;
const MAX_LABELS = 500;
const PREVIEW_SCALE = 0.5;
const HANGTAG_PX = { width: 378, height: 284 }; // 100 × 75 mm @96dpi

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A8E8]";
const FIELD =
  "h-10 w-full rounded-lg border border-[#E5E9F0] bg-white px-3 text-sm text-[#0F1C2E] focus:border-[#00A8E8] focus:outline-none focus:ring-2 focus:ring-[#00A8E8]/25 disabled:opacity-60";
const SUB_BTN = `h-10 rounded-lg border border-[#E5E9F0] bg-white px-4 text-sm font-semibold text-[#475569] transition hover:border-[#1E3A5F]/40 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS}`;

const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
const errMsg = (e: unknown, fallback: string) => (e instanceof Error ? e.message : fallback);

// Ukuran yang tampil di hangtag = saudara varian (product + style + color sama),
// sama seperti CetakLabel & HangtagModal, supaya chip ukuran tidak hilang.
function sizesFor(variant: BarangVariant, products: Product[]): SizeOption[] {
  const product = products.find((p) => p.variants.some((v) => v.id === variant.id));
  const siblings =
    product?.variants.filter((v) => v.styleId === variant.styleId && v.colorId === variant.colorId) ?? [];
  if (siblings.length === 0) return [{ id: variant.sizeId, nama: variant.size.nama }];

  const map = new Map<number, SizeOption & { urutan: number }>();
  for (const v of siblings) map.set(v.sizeId, { id: v.sizeId, nama: v.size.nama, urutan: v.size.urutan ?? 0 });
  return [...map.values()]
    .sort((a, b) => a.urutan - b.urutan || a.nama.localeCompare(b.nama))
    .map(({ id, nama }) => ({ id, nama }));
}

// Daftar kode label dikelola halaman induk supaya modal tetap bisa dipakai
// walau daftar scan sudah kosong (mis. habis disimpan) — dan tetap bisa
// menambah kode manual untuk cetak ulang label.
type ScanLabelPrintModalProps = {
  items: ScanLabelItem[];
  onItemsChange: (next: ScanLabelItem[]) => void;
  onClose: () => void;
};

function ScanLabelPrintModal({ items, onItemsChange, onClose }: ScanLabelPrintModalProps) {
  const electron = isInElectron();

  const [products, setProducts] = useState<Product[]>([]);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(items.map((it) => it.kode)));
  const [labelSize, setLabelSize] = useState<LabelSize>("100x75mm");
  const [customMm, setCustomMm] = useState<CustomLabelMm>({ width: 100, height: 75 });
  const [copies, setCopies] = useState(1);
  const [printers, setPrinters] = useState<PrinterInfo[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState(() => loadDefaultPrinter());
  const [job, setJob] = useState<ScanLabelItem[] | null>(null);
  const [printing, setPrinting] = useState(false);
  const [status, setStatus] = useState<Status | null>(null);
  const [addValue, setAddValue] = useState("");
  const [adding, setAdding] = useState(false);

  const contentRef = useRef<HTMLDivElement>(null);
  const addRef = useRef<HTMLInputElement>(null);

  const page = resolveLabelPage(labelSize, customMm);
  const labelMm = resolveLabelMm(labelSize, customMm);
  const effectiveCopies = Math.max(1, Math.min(MAX_COPIES, Math.floor(copies) || 1));
  const printerLabel = electron ? selectedPrinter || "Printer default OS" : "Dialog cetak browser";

  const sizesByKode = useMemo(() => {
    const map = new Map<string, SizeOption[]>();
    for (const it of items) map.set(it.kode, sizesFor(it.variant, products));
    return map;
  }, [items, products]);

  const barcodeByKode = useMemo(() => {
    const map = new Map<string, string | undefined>();
    for (const it of items) {
      const { style, color, size } = it.variant;
      map.set(it.kode, getManufactureBarcode(style.nama, color.nama, size.nama) ?? undefined);
    }
    return map;
  }, [items]);

  const chosen = useMemo(() => items.filter((it) => selected.has(it.kode)), [items, selected]);
  const totalLabels = chosen.length * effectiveCopies;
  const tooMany = totalLabels > MAX_LABELS;
  const allSelected = items.length > 0 && selected.size === items.length;
  const preview = chosen[0] ?? items[0];

  useEffect(() => {
    let alive = true;
    getProducts()
      .then((data) => alive && setProducts(data))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    addRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!electron) return;
    fetchPrinters()
      .then((available) => {
        setPrinters(available);
        // Printer tersimpan bisa sudah tidak ada — samakan storage dengan UI
        // supaya silent print tidak jatuh ke nama basi.
        setSelectedPrinter((cur) => {
          const next =
            cur && available.some((p) => p.name === cur) ? cur : (available.find((p) => p.isDefault)?.name ?? "");
          if (next !== cur) saveDefaultPrinter(next);
          return next;
        });
      })
      .catch(() => setPrinters([]));
  }, [electron]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !printing) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [printing, onClose]);

  const printFn = useReactToPrint({
    contentRef,
    documentTitle: `Label-QR-${new Date().toISOString().split("T")[0]}`,
    pageStyle: `
      @page { size: ${page}; page-orientation: portrait; margin: 0; }
      @media print {
        html, body { width: ${page.split(" ")[0]} !important; height: ${page.split(" ")[1]} !important; margin: 0 !important; padding: 0 !important; overflow: hidden !important; background: #ffffff !important; }
        body > *:not(.print-document) { display: none !important; }
        .print-document { position: static !important; width: 100% !important; height: auto !important; display: block !important; padding: 0 !important; overflow: visible !important; visibility: visible !important; }
        .print-sheet { break-after: page !important; display: flex !important; align-items: center !important; justify-content: center !important; width: 100% !important; }
        .print-sheet:last-child { break-after: auto !important; }
      }
    `,
    onPrintError: (_location, error) => {
      setStatus({ type: "error", msg: `Gagal print: ${error.message}` });
      beep(false);
    },
    onAfterPrint: () => setJob(null),
  });

  const waitForLabels = async (n: number) => {
    const deadline = Date.now() + Math.max(2000, n * 30);
    while (Date.now() < deadline) {
      const nodes = contentRef.current?.querySelectorAll(".hangtag");
      if (nodes?.length === n) return Array.from(nodes, (el) => (el as HTMLElement).outerHTML);
      await sleep(50);
    }
    return null;
  };

  const handlePrint = async () => {
    if (printing || chosen.length === 0 || tooMany) return;

    const sheets = chosen.flatMap((it) =>
      Array.from({ length: effectiveCopies }, () => it),
    );

    setPrinting(true);
    setStatus(null);
    setJob(sheets);
    let keepJob = false;
    try {
      const htmls = await waitForLabels(sheets.length);
      if (!htmls) {
        setStatus({ type: "error", msg: "Label belum siap dirender — coba cetak ulang." });
        beep(false);
        return;
      }

      if (!electron) {
        keepJob = true;
        printFn();
        return;
      }

      let sent = 0;
      for (let i = 0; i < htmls.length; i += PRINT_CHUNK) {
        const chunk = htmls.slice(i, i + PRINT_CHUNK);
        const result = await printHangtagSilently({
          hangtagHtmls: chunk,
          size: labelSize,
          customMm,
          printerName: selectedPrinter || null,
          copies: 1,
        });
        if (result.status === "error") {
          keepJob = true;
          setStatus({ type: "error", msg: `${sent}/${sheets.length} label terkirim · ${result.message}` });
          beep(false);
          return;
        }
        sent += chunk.length;
      }

      setStatus({ type: "success", msg: `${sheets.length} label terkirim ke ${printerLabel}.` });
      beep(true);
    } catch (e) {
      keepJob = true;
      setStatus({ type: "error", msg: errMsg(e, "Gagal mencetak label.") });
      beep(false);
    } finally {
      if (!keepJob) setJob(null);
      setPrinting(false);
    }
  };

  const toggle = (kode: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(kode)) next.delete(kode);
      else next.add(kode);
      return next;
    });

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(items.map((it) => it.kode)));

  const removeItem = (kode: string) => {
    onItemsChange(items.filter((it) => it.kode !== kode));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(kode);
      return next;
    });
  };

  const clearItems = () => {
    onItemsChange([]);
    setSelected(new Set());
  };

  const handleAddCode = async (e?: FormEvent) => {
    e?.preventDefault();
    const kode = addValue.trim();
    if (!kode || adding || printing) return;
    if (items.some((it) => it.kode.trim().toLowerCase() === kode.toLowerCase())) {
      setAddValue("");
      setStatus({ type: "error", msg: `Kode ${kode} sudah ada di daftar label.` });
      beep(false);
      return;
    }
    setAdding(true);
    setStatus(null);
    try {
      const barang = await getScanBarang(kode);
      const item: ScanLabelItem = { kode: barang.kodeBarang, variant: barang.variant };
      onItemsChange([...items, item]);
      setSelected((prev) => new Set(prev).add(item.kode));
      setAddValue("");
      beep(true);
    } catch (err) {
      setStatus({ type: "error", msg: errMsg(err, `Kode ${kode} tidak ditemukan.`) });
      beep(false);
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1C2E]/60 backdrop-blur-sm sm:items-center sm:p-4"
        role="presentation"
        onClick={() => {
          if (!printing) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="scan-label-title"
          className="relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-[0_4px_20px_rgba(0,0,0,0.12)] sm:max-w-2xl sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-slate-200 sm:hidden" aria-hidden="true" />

          <header className="flex items-start justify-between gap-3 border-b border-[#E5E9F0] px-5 py-4">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-widest text-[#00A8E8]">Cetak label</p>
              <h2 id="scan-label-title" className="mt-0.5 text-lg font-bold text-[#0F1C2E]">
                Label QR barang
              </h2>
              <p className="mt-0.5 truncate text-xs text-[#64748B]">
                {items.length} kode siap dicetak · {printerLabel}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={printing}
              aria-label="Tutup modal"
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[#6B7280] transition hover:bg-[#F5F7FA] hover:text-[#1F2937] disabled:opacity-40 ${FOCUS}`}
            >
              ✕
            </button>
          </header>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <section>
              <form onSubmit={handleAddCode} className="mb-3 flex gap-2">
                <input
                  ref={addRef}
                  type="text"
                  value={addValue}
                  onChange={(e) => setAddValue(e.target.value)}
                  placeholder="Scan / ketik kode barang lalu Enter"
                  aria-label="Tambah kode label"
                  autoComplete="off"
                  disabled={adding || printing}
                  className={`${FIELD} font-mono`}
                />
                <button
                  type="submit"
                  disabled={adding || printing || !addValue.trim()}
                  className={`h-10 shrink-0 rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition hover:bg-[#162C48] disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS}`}
                >
                  {adding ? "…" : "Tambah"}
                </button>
              </form>

              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.1em] text-[#64748B]">
                  Pilih barang ({chosen.length}/{items.length})
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={toggleAll}
                    disabled={printing || items.length === 0}
                    className={`rounded text-xs font-semibold text-[#0088C0] hover:underline disabled:opacity-40 ${FOCUS}`}
                  >
                    {allSelected ? "Batal pilih semua" : "Pilih semua"}
                  </button>
                  <button
                    type="button"
                    onClick={clearItems}
                    disabled={printing || items.length === 0}
                    className={`rounded text-xs font-semibold text-[#EF4444] hover:underline disabled:opacity-40 ${FOCUS}`}
                  >
                    Hapus semua
                  </button>
                </div>
              </div>

              {items.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#E5E9F0] px-4 py-8 text-center">
                  <p className="text-sm font-semibold text-[#475569]">Belum ada kode label</p>
                  <p className="mt-1 text-xs text-[#94A3B8]">
                    Scan atau ketik kode barang di atas. Label tetap bisa dicetak walau daftar scan sudah disimpan.
                  </p>
                </div>
              ) : (
                <ul className="max-h-44 divide-y divide-[#E5E9F0] overflow-y-auto rounded-xl border border-[#E5E9F0]">
                  {items.map((it) => (
                    <li key={it.kode} className="flex items-center gap-2 px-3 py-2 hover:bg-[#F6F8FB]">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={selected.has(it.kode)}
                          onChange={() => toggle(it.kode)}
                          disabled={printing}
                          className="h-4 w-4 shrink-0 accent-[#1E3A5F]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-mono text-sm font-bold">{it.kode}</span>
                          <span className="block truncate text-xs text-[#64748B]">
                            {it.variant.product.nama} · {it.variant.style.nama} · {it.variant.color.nama} ·{" "}
                            {it.variant.size.nama}
                          </span>
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => removeItem(it.kode)}
                        disabled={printing}
                        aria-label={`Hapus ${it.kode} dari daftar label`}
                        title="Hapus dari daftar label"
                        className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[#94A3B8] transition hover:bg-red-50 hover:text-[#EF4444] disabled:opacity-40 ${FOCUS}`}
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-[#64748B]">
                Ukuran label
                <select
                  value={labelSize}
                  disabled={printing}
                  onChange={(e) => {
                    const next = e.target.value as LabelSize;
                    if (next === "custom") setCustomMm(resolveLabelMm(labelSize, customMm));
                    setLabelSize(next);
                  }}
                  className={`${FIELD} mt-1`}
                >
                  {LABEL_SIZE_OPTIONS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-[#64748B]">
                Salinan per label
                <div className="mt-1 flex h-10 items-center overflow-hidden rounded-lg border border-[#E5E9F0] bg-white">
                  <button
                    type="button"
                    aria-label="Kurangi salinan"
                    disabled={printing || effectiveCopies <= 1}
                    onClick={() => setCopies((c) => Math.max(1, c - 1))}
                    className={`grid h-10 w-10 place-items-center text-lg font-bold text-[#475569] hover:bg-slate-50 disabled:opacity-40 ${FOCUS}`}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={MAX_COPIES}
                    value={copies}
                    disabled={printing}
                    aria-label="Salinan per label"
                    onChange={(e) => setCopies(Math.max(0, Number(e.target.value) || 0))}
                    onBlur={() => setCopies(effectiveCopies)}
                    className="h-10 w-14 border-x border-[#E5E9F0] text-center font-mono text-sm font-bold focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                  />
                  <button
                    type="button"
                    aria-label="Tambah salinan"
                    disabled={printing || effectiveCopies >= MAX_COPIES}
                    onClick={() => setCopies((c) => Math.min(MAX_COPIES, c + 1))}
                    className={`grid h-10 w-10 place-items-center text-lg font-bold text-[#475569] hover:bg-slate-50 disabled:opacity-40 ${FOCUS}`}
                  >
                    +
                  </button>
                </div>
              </label>

              {labelSize === "custom" &&
                (["width", "height"] as const).map((k) => (
                  <label key={k} className="text-xs font-medium text-[#64748B]">
                    {k === "width" ? "Lebar" : "Tinggi"} (mm)
                    <input
                      type="number"
                      min={10}
                      max={500}
                      value={customMm[k]}
                      disabled={printing}
                      onChange={(e) => setCustomMm((m) => ({ ...m, [k]: Number(e.target.value) }))}
                      onBlur={() => setCustomMm((m) => sanitizeCustomMm(m))}
                      className={`${FIELD} mt-1`}
                    />
                  </label>
                ))}
            </section>

            {electron ? (
              <label className="block text-xs font-medium text-[#64748B]">
                Printer
                <select
                  value={selectedPrinter}
                  disabled={printing}
                  onChange={(e) => {
                    setSelectedPrinter(e.target.value);
                    saveDefaultPrinter(e.target.value);
                  }}
                  className={`${FIELD} mt-1`}
                >
                  <option value="">Default OS Printer</option>
                  {printers.map((p) => (
                    <option key={p.name} value={p.name}>
                      {p.displayName || p.name}
                      {p.isDefault ? " (Default)" : ""}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] font-normal text-[#94A3B8]">
                  Cetak langsung tanpa dialog (silent print).
                </span>
              </label>
            ) : (
              <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs leading-snug text-amber-800">
                Mode browser: dialog cetak akan muncul. Di aplikasi Electron label langsung tercetak (silent print).
              </p>
            )}

            <section>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-[#64748B]">Pratinjau</p>
              <div
                className="flex justify-center overflow-hidden rounded-xl border border-[#E5E9F0] p-3"
                style={{
                  backgroundColor: "#F1F5F9",
                  backgroundImage: "radial-gradient(#CBD5E1 1px, transparent 1px)",
                  backgroundSize: "16px 16px",
                }}
              >
                {preview ? (
                  <div
                    style={{
                      width: HANGTAG_PX.width * PREVIEW_SCALE,
                      height: HANGTAG_PX.height * PREVIEW_SCALE,
                    }}
                  >
                    <div style={{ transform: `scale(${PREVIEW_SCALE})`, transformOrigin: "top left" }}>
                      <Hangtag
                        productName={preview.variant.product.nama}
                        styleName={preview.variant.style.nama}
                        colorName={preview.variant.color.nama}
                        sizeName={preview.variant.size.nama}
                        sizes={sizesByKode.get(preview.kode) ?? []}
                        selectedSizeId={preview.variant.sizeId}
                        kodeVariant={preview.variant.kodeVariant ?? `Variant #${preview.variant.id}`}
                        qrValue={preview.kode}
                        barcodeValue={barcodeByKode.get(preview.kode)}
                      />
                    </div>
                  </div>
                ) : (
                  <p className="py-8 text-sm text-[#94A3B8]">Pilih barang untuk melihat pratinjau.</p>
                )}
              </div>
            </section>

            {tooMany && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C]">
                {totalLabels} label melebihi batas {MAX_LABELS} sekali cetak — kurangi pilihan atau salinan.
              </p>
            )}
            {status && (
              <p
                role={status.type === "error" ? "alert" : "status"}
                className={`rounded-lg px-3 py-2 text-xs font-semibold ${
                  status.type === "error" ? "bg-red-50 text-[#B91C1C]" : "bg-[#10B981]/10 text-[#059669]"
                }`}
              >
                {status.msg}
              </p>
            )}
          </div>

          <footer className="flex flex-wrap items-center gap-2 border-t border-[#E5E9F0] px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <p className="mr-auto text-xs text-[#64748B]">
              {totalLabels} label · {labelMm.width}×{labelMm.height} mm
            </p>
            <button type="button" onClick={onClose} disabled={printing} className={SUB_BTN}>
              Tutup
            </button>
            <button
              type="button"
              onClick={() => void handlePrint()}
              disabled={printing || chosen.length === 0 || tooMany}
              className={`flex h-10 items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-5 text-sm font-bold text-white transition hover:bg-[#162C48] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 ${FOCUS}`}
            >
              {printing ? (
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" aria-hidden="true" />
              ) : (
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                </svg>
              )}
              {printing ? "Mengirim…" : `Cetak ${totalLabels} label`}
            </button>
          </footer>
        </div>
      </div>

      {/* Portal ke body: aturan print `body > *:not(.print-document)` di CetakLabel
          hanya menyisakan dokumen ini saat window.print jalan. */}
      {createPortal(
        <div
          ref={contentRef}
          className="print-document pointer-events-none fixed left-0 top-0 h-px w-px overflow-hidden opacity-0 print:static print:flex print:h-auto print:w-full print:items-center print:justify-center print:overflow-visible print:opacity-100"
          aria-hidden="true"
        >
          {job?.map((it, i) => (
            <div key={`${it.kode}-${i}`} className="print-sheet">
              <HangtagFit widthMm={labelMm.width} heightMm={labelMm.height}>
                <Hangtag
                  productName={it.variant.product.nama}
                  styleName={it.variant.style.nama}
                  colorName={it.variant.color.nama}
                  sizeName={it.variant.size.nama}
                  sizes={sizesByKode.get(it.kode) ?? []}
                  selectedSizeId={it.variant.sizeId}
                  kodeVariant={it.variant.kodeVariant ?? `Variant #${it.variant.id}`}
                  qrValue={it.kode}
                  barcodeValue={barcodeByKode.get(it.kode)}
                />
              </HangtagFit>
            </div>
          ))}
        </div>,
        document.body,
      )}
    </>
  );
}

export default ScanLabelPrintModal;
