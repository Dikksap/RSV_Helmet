function startOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addDays(d: Date, amount: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + amount);
}

export const DATE_PRESETS = [
  { label: "Hari Ini", getRange: () => { const d = startOfDay(new Date()); return { start: d, end: d }; } },
  { label: "Kemarin", getRange: () => { const d = addDays(startOfDay(new Date()), -1); return { start: d, end: d }; } },
  { label: "Minggu Ini", getRange: () => {
    const today = startOfDay(new Date());
    const monday = addDays(today, -((today.getDay() + 6) % 7));
    return { start: monday, end: addDays(monday, 6) };
  } },
  { label: "7 Hari Terakhir", getRange: () => { const end = startOfDay(new Date()); return { start: addDays(end, -6), end }; } },
  { label: "30 Hari Terakhir", getRange: () => { const end = startOfDay(new Date()); return { start: addDays(end, -29), end }; } },
  { label: "Bulan Ini", getRange: () => { const d = startOfDay(new Date()); return { start: new Date(d.getFullYear(), d.getMonth(), 1), end: new Date(d.getFullYear(), d.getMonth() + 1, 0) }; } },
  { label: "Bulan Lalu", getRange: () => { const d = startOfDay(new Date()); return { start: new Date(d.getFullYear(), d.getMonth() - 1, 1), end: new Date(d.getFullYear(), d.getMonth(), 0) }; } },
] as const;

export function formatDateInput(date: Date): string {
  return date.toLocaleDateString("sv-SE");
}

export function getPresetRange(label: string): { start: string; end: string } | null {
  const preset = DATE_PRESETS.find((item) => item.label === label);
  if (!preset) return null;
  const { start, end } = preset.getRange();
  return { start: formatDateInput(start), end: formatDateInput(end) };
}
