import { useEffect } from "react";
import { CetakLabelPanel } from "./CetakLabelPanel";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00A8E8]";

/**
 * Modal Cetak Label — isi & alurnya sama dengan halaman /cetak-label
 * (pilih varian → jumlah → generate kode → cetak), dipakai dari halaman lain
 * supaya operator tidak perlu pindah halaman.
 */
export default function CetakLabelModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    // Kunci scroll halaman di belakang modal.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[#0F1C2E]/55 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cetak-label-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative flex h-[94dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[#E5E9F0] bg-white shadow-[0_24px_64px_rgba(15,28,46,0.28)] sm:h-auto sm:max-h-[92dvh] sm:max-w-6xl sm:rounded-2xl"
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[#E5E9F0] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h2 id="cetak-label-modal-title" className="text-base font-bold tracking-tight text-[#0F1C2E]">
              Cetak Label
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">Pilih varian, atur jumlah, lalu cetak.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 ${FOCUS}`}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <CetakLabelPanel embedded />
        </div>
      </div>
    </div>
  );
}
