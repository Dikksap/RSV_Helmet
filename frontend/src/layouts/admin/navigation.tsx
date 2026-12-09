import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
  faArchive,
  faBook,
  faBoxesStacked,
  faClipboardCheck,
  faClipboardList,
  faDatabase,
  faGear,
  faHouse,
  faKey,
  faLayerGroup,
  faListUl,
  faPlug,
  faSitemap,
  faTags,
  faUsers,
  faWarehouse,
} from "@fortawesome/free-solid-svg-icons";

/**
 * Interface untuk item menu navigasi tunggal
 */
export interface NavItem {
  to: string;
  label: string;
  icon: IconDefinition;
  end?: boolean;
  description?: string;
}

/**
 * Interface untuk grup/kategori navigasi dengan sub-menu (children)
 */
export interface NavGroup {
  label: string;
  icon: IconDefinition;
  children: NavItem[];
  description?: string;
}

export const NAV_MAIN: NavItem[] = [
  {
    to: "/admin/home",
    label: "Beranda",
    icon: faHouse,
    end: true,
  },
];

export const BARANG_PRODUKSI: NavGroup = {
  label: "Barang Produksi",
  icon: faBoxesStacked,
  description: "Kelola aktivitas dan proses produksi",
  children: [
    {
      to: "/admin/barang",
      label: "Daftar Produksi Helm",
      icon: faBoxesStacked,
      description: "Data master produksi helm",
    },
    {
      to: "/admin/stok-produksi",
      label: "Stok Produksi Koli",
      icon: faArchive,
      end: true,
      description: "Stok koli hasil produksi",
    },
    {
      to: "/admin/arsip-stok-produksi",
      label: "Arsip Stok Koli",
      icon: faArchive,
      end: true,
      description: "Arsip stok koli per tanggal",
    },
    {
      to: "/admin/pengaturan",
      label: "Pengaturan",
      icon: faGear,
      end: false,
      description: "Konfigurasi sistem produksi",
    },
  ],
};

export const MANAJEMEN: NavGroup = {
  label: "Manajemen",
  icon: faClipboardList,
  description: "Kelola data dan kebutuhan operasional",
  children: [
    {
      to: "/admin/plan-production",
      label: "Jadwal Produksi",
      icon: faClipboardList,
      end: false,
      description: "Perencanaan waktu produksi",
    },
    {
      to: "/admin/realisasi-produksi",
      label: "Realisasi Produksi",
      icon: faClipboardCheck,
      end: false,
      description: "Pencatatan aktual produksi",
    },
    {
      to: "/admin/batch",
      label: "Kelola Batch",
      icon: faLayerGroup,
      end: true,
      description: "Pengelompokan batch produksi",
    },
    {
      to: "/admin/bom",
      label: "Penyusun BOM",
      icon: faLayerGroup,
      end: true,
      description: "Susun komponen dan level BOM produk",
    },
    {
      to: "/admin/bom/daftar",
      label: "Daftar BOM",
      icon: faListUl,
      end: true,
      description: "Lihat BOM produk dan komponen per level",
    },
  ],
};

export const WAREHOUSE: NavGroup = {
  label: "Warehouse",
  icon: faWarehouse,
  description: "Kelola aktivitas dan persediaan warehouse",
  children: [
    {
      to: "/admin/item",
      label: "Master Item & Material",
      icon: faTags,
      end: true,
      description: "Katalog data item dan material",
    },
    {
      to: "/admin/gudang",
      label: "Kelola Gudang",
      icon: faWarehouse,
      end: true,
      description: "Master lokasi penyimpanan barang",
    },
  ],
};

export const KARYAWAN: NavGroup = {
  label: "Karyawan",
  icon: faUsers,
  description: "Kelola data master karyawan",
  children: [
    {
      to: "/admin/karyawan",
      label: "Kelola Karyawan",
      icon: faUsers,
      end: true,
      description: "Data personalia karyawan",
    },
    {
      to: "/admin/divisi",
      label: "Kelola Divisi",
      icon: faSitemap,
      end: true,
      description: "Struktur organisasi divisi",
    },
    {
      to: "/admin/user",
      label: "Kelola User",
      icon: faUsers,
      end: true,
      description: "Akun pengguna sistem",
    },
    {
      to: "/admin/role",
      label: "Kelola Permission",
      icon: faKey,
      end: true,
      description: "Hak akses & peran pengguna",
    },
  ],
};

export const NAV_MANAGEMENT: NavItem[] = [
  {
    to: "/",
    label: "Halaman Utama",
    icon: faHouse,
    end: false,
    description: "Kembali ke landing page publik",
  },
];

export const PENGATURAN: NavGroup = {
  label: "Pengaturan",
  icon: faGear,
  description: "Pengaturan & konfigurasi sistem",
  children: [
    {
      to: "/admin/pengaturan/variant-produk",
      label: "Variant Produk",
      icon: faTags,
      end: false,
      description: "Kategori & variasi produk",
    },
    {
      to: "/admin/pengaturan/master-data",
      label: "Master Data",
      icon: faDatabase,
      end: false,
      description: "Kelola data acuan sistem",
    },
  ],
};

export const NAV_INTEGRASI: NavGroup = {
  label: "Integrasi",
  icon: faPlug,
  description: "Hubungkan sistem dengan layanan luar",
  children: [
    {
      to: "/admin/integrasi-jurnal",
      label: "Data Mekari Jurnal",
      icon: faBook,
      end: false,
      description: "Sinkronisasi akuntansi Jurnal",
    },
  ],
};