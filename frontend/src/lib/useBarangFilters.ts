import { useEffect, useMemo, useState } from "react";
import { EMPTY_BARANG_FILTERS, patchFilters, toListParams, type BarangFilterState } from "./barangFilters";

export function useBarangFilters() {
  const [filters, setFilters] = useState<BarangFilterState>({ ...EMPTY_BARANG_FILTERS });
  const [debouncedQ, setDebouncedQ] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQ(filters.q.trim()), 400);
    return () => window.clearTimeout(timer);
  }, [filters.q]);

  const patch = (p: Partial<BarangFilterState>) => setFilters((s) => patchFilters(s, p));
  const reset = () => setFilters({ ...EMPTY_BARANG_FILTERS });
  const setPage = (page: number) => setFilters((s) => ({ ...s, page }));
  const listParams = useMemo(
    () => toListParams(filters, { q: debouncedQ }),
    [filters, debouncedQ],
  );
  const key = JSON.stringify(listParams);
  const hasActiveFilters = useMemo(
    () => Object.entries(EMPTY_BARANG_FILTERS).some(([k, v]) => (filters as unknown as Record<string, unknown>)[k] !== v),
    [filters],
  );

  return { filters, patch, reset, setPage, listParams, key, hasActiveFilters };
}
