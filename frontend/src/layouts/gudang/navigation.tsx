import { faArchive, faBoxesStacked, faClipboardList, faHouse, faTags, faWarehouse } from "@fortawesome/free-solid-svg-icons";

import type { NavGroup, NavItem } from "../RoleLayout";

export const GUDANG_MAIN: NavItem[] = [
  { to: "/gudang/home", label: "Beranda", icon: faHouse, end: true },
];

export const GUDANG_BARANG: NavGroup = {
  label: "Barang",
  icon: faBoxesStacked,
  children: [
    { to: "/gudang/barang", label: "Daftar Barang", icon: faBoxesStacked },
    { to: "/gudang/stok-produksi", label: "Stok Produksi", icon: faArchive, end: true },
    { to: "/gudang/arsip-stok-produksi", label: "Arsip Stok", icon: faArchive, end: true },
    { to: "/gudang/mutasi", label: "Riwayat Mutasi", icon: faClipboardList, end: true },
  ],
};

export const GUDANG_WAREHOUSE: NavGroup = {
  label: "Warehouse",
  icon: faArchive,
  children: [
    { to: "/gudang/item", label: "Master Item & Material", icon: faTags, end: true },
    { to: "/gudang/gudang", label: "Kelola Gudang", icon: faWarehouse, end: true },
  ],
};

export const GUDANG_GROUPS: NavGroup[] = [GUDANG_BARANG, GUDANG_WAREHOUSE].filter(
  (g) => g.children.length > 0,
);
