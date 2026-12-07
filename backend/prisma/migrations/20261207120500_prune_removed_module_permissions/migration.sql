-- Bersihkan permission milik modul yang sudah dihapus
-- (inventory, quality/QC, repair, dan shipment).
DELETE FROM `RolePermission`
WHERE `permissionId` IN (
  SELECT `id` FROM `Permission`
  WHERE `kelompok` IN ('INVENTORY', 'QUALITY', 'REPAIR', 'SHIPMENT')
);

DELETE FROM `Permission`
WHERE `kelompok` IN ('INVENTORY', 'QUALITY', 'REPAIR', 'SHIPMENT');
