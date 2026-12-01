CREATE INDEX `Barang_createdAt_idx` ON `Barang`(`createdAt`);
CREATE INDEX `Barang_status_createdAt_idx` ON `Barang`(`status`, `createdAt`);
CREATE INDEX `Barang_variantId_createdAt_idx` ON `Barang`(`variantId`, `createdAt`);
CREATE INDEX `RiwayatBarang_barangId_status_idx` ON `RiwayatBarang`(`barangId`, `status`);
