
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import logoUrl from "../../assets/logo.svg";
import {
  checkSession,
  clearAuth,
  getToken,
  getUser,
  isAuthenticated,
  logout,
} from "../../api/auth";
import { signOutFirebase } from "../../lib/firebase";
import { useStatusOptions } from "../../lib/useStatusOptions";
import { DUS_CAPACITY } from "../../lib/dus";

type Module = {
  title: string;
  to: string;
  icon: ReactNode;
  roles: string[];
};

const ROLE_LABELS: Record<string, string> = {
  admin: "Administrator",
  gudang: "Gudang",
  produksi: "Produksi",
  user: "Operator",
  supervisor: "Supervisor",
  qc: "Quality Control",
};

const roleLabel = (role?: string) =>
  role ? ROLE_LABELS[role] ?? role : "";

const icon = (children: ReactNode) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-5 w-5"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const ICONS = {
  scan: icon(
    <>
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <path d="M14 14h3v3h-3zM20 14v1M14 20h1M18 20h3" />
    </>
  ),
  print: icon(
    <>
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="7" rx="1" />
    </>
  ),
  inventory: icon(
    <>
      <path d="m12 3 9 4.5v9L12 21l-9-4.5v-9L12 3Z" />
      <path d="m3 7.5 9 4.5 9-4.5M12 12v9" />
    </>
  ),
  dashboard: icon(
    <>
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <rect x="13" y="3" width="8" height="5" rx="1" />
      <rect x="13" y="10" width="8" height="11" rx="1" />
      <rect x="3" y="13" width="8" height="8" rx="1" />
    </>
  ),
};

const MODULES: { title: string; items: Module[] }[] = [
  {
    title: "Operator",
    items: [
      {
        title: "Scan Barang",
        to: "/scan-qr",
        icon: ICONS.scan,
        roles: ["admin", "user"],
      },
      {
        title: "Cetak Label",
        to: "/cetak-label",
        icon: ICONS.print,
        roles: ["admin", "user"],
      },
    ],
  },
  {
    title: "Administrasi",
    items: [
      {
        title: "Inventaris",
        to: "/admin/barang",
        icon: ICONS.inventory,
        roles: ["admin"],
      },
      {
        title: "Dashboard",
        to: "/admin/home",
        icon: ICONS.dashboard,
        roles: ["admin"],
      },
    ],
  },
];

function ScanSheet({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"semua" | "dus">("semua");
  const { options, loading, error } = useStatusOptions();

  const go = (status?: string) => {
    const params = new URLSearchParams();

    if (mode === "dus") params.set("mode", "dus");
    if (status) params.set("status", status);

    const query = params.toString();
    navigate(query ? `/scan-qr?${query}` : "/scan-qr");
  };

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKey);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="scan-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md overflow-hidden rounded-t-2xl bg-white shadow-xl sm:rounded-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
          <h2 id="scan-title" className="text-sm font-semibold text-slate-900">
            Scan Barang
          </h2>
          <button
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-lg px-2 py-1 text-lg text-slate-400 hover:bg-slate-100"
          >
            ×
          </button>
        </div>

        <div className="p-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {(["semua", "dus"] as const).map((value) => (
              <button
                key={value}
                onClick={() => setMode(value)}
                className={`rounded-md px-3 py-2 text-xs font-medium ${
                  mode === value
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500"
                }`}
              >
                {value === "semua" ? "Semua Barang" : `Per Dus (${DUS_CAPACITY})`}
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-1">
            <button
              onClick={() => go()}
              className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-sm hover:bg-slate-50"
            >
              <span>Tanpa status</span>
              <span className="text-slate-400">→</span>
            </button>

            {loading && (
              <p className="px-3 py-3 text-xs text-slate-400">Memuat status...</p>
            )}

            {error && (
              <p className="px-3 py-2 text-xs text-red-600">{error}</p>
            )}

            {!loading &&
              options.map((option) => (
                <button
                  key={option.value}
                  onClick={() => go(option.value)}
                  className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-left hover:bg-slate-50"
                >
                  <span className="flex items-center gap-3">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: option.warna ?? "#94A3B8" }}
                    />
                    <span className="text-sm font-medium text-slate-700">
                      {option.label}
                    </span>
                  </span>
                  <span className="text-slate-400">→</span>
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function LandingPage() {
  const navigate = useNavigate();
  const [role, setRole] = useState<string | undefined>(
    () => getUser()?.role
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);

  const user = role ? getUser() : null;
  const name = user?.name ?? "Operator";

  const dashboardTo =
    role === "admin"
      ? "/admin/home"
      : role === "gudang"
        ? "/gudang/home"
        : null;

  const workTo = dashboardTo ?? (role === "user" ? "/scan-qr" : null);

  useEffect(() => {
    let cancelled = false;

    if (isAuthenticated()) {
      checkSession().then((fresh) => {
        if (cancelled) return;
        if (!fresh) clearAuth();
        setRole(fresh ?? undefined);
      });
    }

    const updateRole = () => setRole(getUser()?.role);

    window.addEventListener("storage", updateRole);
    window.addEventListener("rsv:auth-updated", updateRole);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", updateRole);
      window.removeEventListener("rsv:auth-updated", updateRole);
    };
  }, []);

  useEffect(() => {
    const closeMenu = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", closeMenu);
    return () => window.removeEventListener("keydown", closeMenu);
  }, []);

  const handleLogout = async () => {
    setMenuOpen(false);

    const token = getToken();
    if (token) await logout(token).catch(() => undefined);

    await signOutFirebase();
    clearAuth();
    setRole(undefined);
    navigate("/");
  };

  const startScan = () => {
    if (!role) {
      navigate("/login");
      return;
    }

    setScanOpen(true);
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 font-[Inter,sans-serif] text-slate-800">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center">
            <img src={logoUrl} alt="RSV Helmet" className="h-8 w-auto" />
          </Link>

          {role ? (
            <div className="relative">
              <button
                onClick={() => setMenuOpen((value) => !value)}
                className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-slate-50"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-slate-800 text-xs font-semibold text-white">
                  {name
                    .split(/\s+/)
                    .map((part) => part[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </span>
                <span className="hidden text-sm font-medium sm:block">
                  {name}
                </span>
                <span className="text-xs text-slate-400">▼</span>
              </button>

              {menuOpen && (
                <>
                  <button
                    aria-label="Tutup menu"
                    className="fixed inset-0 z-40 cursor-default"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
                    <div className="border-b border-slate-100 px-4 py-3">
                      <p className="truncate text-sm font-semibold">{name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {user?.email}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {roleLabel(role)}
                      </p>
                    </div>

                    {workTo && (
                      <Link
                        to={workTo}
                        onClick={() => setMenuOpen(false)}
                        className="block px-4 py-2.5 text-sm hover:bg-slate-50"
                      >
                        Dashboard
                      </Link>
                    )}

                    {["admin", "gudang", "user", "produksi", "qc"].includes(
                      role
                    ) && (
                      <Link
                        to="/profil"
                        onClick={() => setMenuOpen(false)}
                        className="block px-4 py-2.5 text-sm hover:bg-slate-50"
                      >
                        Profil Saya
                      </Link>
                    )}

                    <button
                      onClick={handleLogout}
                      className="w-full border-t border-slate-100 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50"
                    >
                      Logout
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Login
            </Link>
          )}
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {/* Page heading */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-slate-900">
              {role ? "Menu Utama" : "RSV Helmet"}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {role
                ? `${name} · ${roleLabel(role)}`
                : "Sistem Inventaris"}
            </p>
          </div>

          <button
            onClick={startScan}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-700"
          >
            {ICONS.scan}
            Scan Barang
          </button>
        </div>

        {/* Modules */}
        <div className="space-y-6">
          {MODULES.map((section) => (
            <section key={section.title}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {section.title}
                </h2>
                <span className="text-[11px] text-slate-400">
                  {section.items.length} modul
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {section.items.map((module) => {
                  const allowed = !!role && module.roles.includes(role);
                  const guest = !role;

                  const content = (
                    <>
                      <span
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
                          allowed
                            ? "bg-sky-50 text-sky-600"
                            : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {module.icon}
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold text-slate-800">
                          {module.title}
                        </span>
                        <span className="mt-0.5 block text-[11px] text-slate-400">
                          {allowed
                            ? "Buka modul"
                            : guest
                              ? "Login diperlukan"
                              : "Akses tidak tersedia"}
                        </span>
                      </span>

                      <span className="text-sm text-slate-400">
                        {allowed || guest ? "→" : "🔒"}
                      </span>
                    </>
                  );

                  const className =
                    "flex min-h-[68px] items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-sky-300 hover:bg-slate-50";

                  if (allowed) {
                    return (
                      <Link
                        key={module.title}
                        to={module.to}
                        className={className}
                      >
                        {content}
                      </Link>
                    );
                  }

                  if (guest) {
                    return (
                      <Link
                        key={module.title}
                        to="/login"
                        className={className}
                      >
                        {content}
                      </Link>
                    );
                  }

                  return (
                    <div
                      key={module.title}
                      aria-disabled="true"
                      className={`${className} cursor-not-allowed opacity-60`}
                    >
                      {content}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 text-[11px] text-slate-400 sm:px-6">
          <span>RSV Helmet</span>
          <span>© {new Date().getFullYear()}</span>
        </div>
      </footer>

      {scanOpen && (
        <ScanSheet onClose={() => setScanOpen(false)} />
      )}
    </div>
  );
}

export default LandingPage;
