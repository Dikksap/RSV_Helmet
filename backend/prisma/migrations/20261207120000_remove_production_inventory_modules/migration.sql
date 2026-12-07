-- DropForeignKey
ALTER TABLE `Barang` DROP FOREIGN KEY `Barang_hasilProduksiHarianItemId_fkey`;

-- DropForeignKey
ALTER TABLE `Barang` DROP FOREIGN KEY `Barang_qualityInspectionLineId_fkey`;

-- DropForeignKey
ALTER TABLE `CustomerShipment` DROP FOREIGN KEY `CustomerShipment_createdById_fkey`;

-- DropForeignKey
ALTER TABLE `CustomerShipment` DROP FOREIGN KEY `CustomerShipment_fromLocationId_fkey`;

-- DropForeignKey
ALTER TABLE `CustomerShipment` DROP FOREIGN KEY `CustomerShipment_postedById_fkey`;

-- DropForeignKey
ALTER TABLE `CustomerShipmentLine` DROP FOREIGN KEY `CustomerShipmentLine_barangId_fkey`;

-- DropForeignKey
ALTER TABLE `CustomerShipmentLine` DROP FOREIGN KEY `CustomerShipmentLine_shipmentId_fkey`;

-- DropForeignKey
ALTER TABLE `FinishedGoodsReceipt` DROP FOREIGN KEY `FinishedGoodsReceipt_locationId_fkey`;

-- DropForeignKey
ALTER TABLE `FinishedGoodsReceipt` DROP FOREIGN KEY `FinishedGoodsReceipt_receivedById_fkey`;

-- DropForeignKey
ALTER TABLE `FinishedGoodsReceiptLine` DROP FOREIGN KEY `FinishedGoodsReceiptLine_barangId_fkey`;

-- DropForeignKey
ALTER TABLE `FinishedGoodsReceiptLine` DROP FOREIGN KEY `FinishedGoodsReceiptLine_qualityInspectionLineId_fkey`;

-- DropForeignKey
ALTER TABLE `FinishedGoodsReceiptLine` DROP FOREIGN KEY `FinishedGoodsReceiptLine_receiptId_fkey`;

-- DropForeignKey
ALTER TABLE `HasilProduksiPemakaian` DROP FOREIGN KEY `HasilProduksiPemakaian_hasilProduksiHarianItemId_fkey`;

-- DropForeignKey
ALTER TABLE `HasilProduksiPemakaian` DROP FOREIGN KEY `HasilProduksiPemakaian_pemakaianMaterialItemId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryLocation` DROP FOREIGN KEY `InventoryLocation_divisiId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryLocation` DROP FOREIGN KEY `InventoryLocation_gudangId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_barangId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_batchId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_fromLocationId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_hasilProduksiHarianId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_hasilProduksiHarianItemId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_pemakaianMaterialItemId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_produksiHarianId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_reversalOfId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_toLocationId_fkey`;

-- DropForeignKey
ALTER TABLE `InventoryMovement` DROP FOREIGN KEY `InventoryMovement_userId_fkey`;

-- DropForeignKey
ALTER TABLE `Item` DROP FOREIGN KEY `Item_defaultInventoryLocationId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterial` DROP FOREIGN KEY `PemakaianMaterial_divisiId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterial` DROP FOREIGN KEY `PemakaianMaterial_hasilProduksiHarianId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterial` DROP FOREIGN KEY `PemakaianMaterial_permintaanId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterial` DROP FOREIGN KEY `PemakaianMaterial_userId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterial` DROP FOREIGN KEY `PemakaianMaterial_wipTransferId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterialItem` DROP FOREIGN KEY `PemakaianMaterialItem_hasilProduksiHarianItemId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterialItem` DROP FOREIGN KEY `PemakaianMaterialItem_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterialItem` DROP FOREIGN KEY `PemakaianMaterialItem_pemakaianId_fkey`;

-- DropForeignKey
ALTER TABLE `PemakaianMaterialItem` DROP FOREIGN KEY `PemakaianMaterialItem_permintaanBarangItemId_fkey`;

-- DropForeignKey
ALTER TABLE `PermintaanBarang` DROP FOREIGN KEY `PermintaanBarang_divisiApproverId_fkey`;

-- DropForeignKey
ALTER TABLE `PermintaanBarang` DROP FOREIGN KEY `PermintaanBarang_divisiPemintaId_fkey`;

-- DropForeignKey
ALTER TABLE `PermintaanBarangItem` DROP FOREIGN KEY `PermintaanBarangItem_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `PermintaanBarangItem` DROP FOREIGN KEY `PermintaanBarangItem_permintaanId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionCapacity` DROP FOREIGN KEY `ProductionCapacity_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionOrderItem` DROP FOREIGN KEY `ProductionOrderItem_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionOrderItem` DROP FOREIGN KEY `ProductionOrderItem_variantId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRealization` DROP FOREIGN KEY `ProductionRealization_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRealization` DROP FOREIGN KEY `ProductionRealization_variantId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRealizationStage` DROP FOREIGN KEY `ProductionRealizationStage_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRoutingStage` DROP FOREIGN KEY `ProductionRoutingStage_divisiId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRoutingStage` DROP FOREIGN KEY `ProductionRoutingStage_routingId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRoutingStageInput` DROP FOREIGN KEY `ProductionRoutingStageInput_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRoutingStageInput` DROP FOREIGN KEY `ProductionRoutingStageInput_routingStageId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRoutingStageOutput` DROP FOREIGN KEY `ProductionRoutingStageOutput_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionRoutingStageOutput` DROP FOREIGN KEY `ProductionRoutingStageOutput_routingStageId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionScheduleAllocEdit` DROP FOREIGN KEY `ProductionScheduleAllocEdit_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionScheduleAllocEdit` DROP FOREIGN KEY `ProductionScheduleAllocEdit_variantId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionScheduleTargetEdit` DROP FOREIGN KEY `ProductionScheduleTargetEdit_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionWorkOrder` DROP FOREIGN KEY `ProductionWorkOrder_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `ProductionWorkOrder` DROP FOREIGN KEY `ProductionWorkOrder_routingStageId_fkey`;

-- DropForeignKey
ALTER TABLE `ProduksiHarian` DROP FOREIGN KEY `ProduksiHarian_divisiId_fkey`;

-- DropForeignKey
ALTER TABLE `ProduksiHarian` DROP FOREIGN KEY `ProduksiHarian_tujuanLocationId_fkey`;

-- DropForeignKey
ALTER TABLE `ProduksiHarian` DROP FOREIGN KEY `ProduksiHarian_userId_fkey`;

-- DropForeignKey
ALTER TABLE `ProduksiHarianItem` DROP FOREIGN KEY `ProduksiHarianItem_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `ProduksiHarianItem` DROP FOREIGN KEY `ProduksiHarianItem_produksiHarianId_fkey`;

-- DropForeignKey
ALTER TABLE `ProduksiHarianItem` DROP FOREIGN KEY `ProduksiHarianItem_sumberLocationId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityDefect` DROP FOREIGN KEY `QualityDefect_foundAtDivisionId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityDefect` DROP FOREIGN KEY `QualityDefect_inspectionLineId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityDefect` DROP FOREIGN KEY `QualityDefect_originDivisionId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityDefect` DROP FOREIGN KEY `QualityDefect_repairDivisionId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspection` DROP FOREIGN KEY `QualityInspection_inspectorId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspection` DROP FOREIGN KEY `QualityInspection_reopenedFromId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspectionLine` DROP FOREIGN KEY `QualityInspectionLine_barangId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspectionLine` DROP FOREIGN KEY `QualityInspectionLine_inspectionId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspectionLine` DROP FOREIGN KEY `QualityInspectionLine_pemakaianMaterialItemId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspectionLine` DROP FOREIGN KEY `QualityInspectionLine_productVariantId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspectionLine` DROP FOREIGN KEY `QualityInspectionLine_productionRoutingId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspectionLine` DROP FOREIGN KEY `QualityInspectionLine_reopenedFromLineId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityInspectionLine` DROP FOREIGN KEY `QualityInspectionLine_repairAttemptId_fkey`;

-- DropForeignKey
ALTER TABLE `QualityRejectReason` DROP FOREIGN KEY `QualityRejectReason_createdById_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAssignment` DROP FOREIGN KEY `RepairAssignment_assignedById_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAssignment` DROP FOREIGN KEY `RepairAssignment_defectId_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAssignment` DROP FOREIGN KEY `RepairAssignment_inspectionLineId_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAssignment` DROP FOREIGN KEY `RepairAssignment_repairDivisionId_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAssignment` DROP FOREIGN KEY `RepairAssignment_reviewedById_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAttempt` DROP FOREIGN KEY `RepairAttempt_assignmentId_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAttempt` DROP FOREIGN KEY `RepairAttempt_performedById_fkey`;

-- DropForeignKey
ALTER TABLE `RepairAttempt` DROP FOREIGN KEY `RepairAttempt_reviewedById_fkey`;

-- DropForeignKey
ALTER TABLE `ShipmentReturn` DROP FOREIGN KEY `ShipmentReturn_receivedById_fkey`;

-- DropForeignKey
ALTER TABLE `ShipmentReturn` DROP FOREIGN KEY `ShipmentReturn_shipmentId_fkey`;

-- DropForeignKey
ALTER TABLE `ShipmentReturn` DROP FOREIGN KEY `ShipmentReturn_toLocationId_fkey`;

-- DropForeignKey
ALTER TABLE `ShipmentReturnLine` DROP FOREIGN KEY `ShipmentReturnLine_returnId_fkey`;

-- DropForeignKey
ALTER TABLE `ShipmentReturnLine` DROP FOREIGN KEY `ShipmentReturnLine_shipmentLineId_fkey`;

-- DropForeignKey
ALTER TABLE `StockAdjustment` DROP FOREIGN KEY `StockAdjustment_approvedById_fkey`;

-- DropForeignKey
ALTER TABLE `StockAdjustment` DROP FOREIGN KEY `StockAdjustment_batchId_fkey`;

-- DropForeignKey
ALTER TABLE `StockAdjustment` DROP FOREIGN KEY `StockAdjustment_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `StockAdjustment` DROP FOREIGN KEY `StockAdjustment_locationId_fkey`;

-- DropForeignKey
ALTER TABLE `StockAdjustment` DROP FOREIGN KEY `StockAdjustment_movementId_fkey`;

-- DropForeignKey
ALTER TABLE `StockAdjustment` DROP FOREIGN KEY `StockAdjustment_requestedById_fkey`;

-- DropForeignKey
ALTER TABLE `StockAdjustment` DROP FOREIGN KEY `StockAdjustment_reviewedById_fkey`;

-- DropForeignKey
ALTER TABLE `StockBalance` DROP FOREIGN KEY `StockBalance_barangId_fkey`;

-- DropForeignKey
ALTER TABLE `StockBalance` DROP FOREIGN KEY `StockBalance_batchId_fkey`;

-- DropForeignKey
ALTER TABLE `StockBalance` DROP FOREIGN KEY `StockBalance_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `StockBalance` DROP FOREIGN KEY `StockBalance_locationId_fkey`;

-- DropForeignKey
ALTER TABLE `StockBalance` DROP FOREIGN KEY `StockBalance_pemakaianMaterialItemId_fkey`;

-- DropForeignKey
ALTER TABLE `StokItemMutasi` DROP FOREIGN KEY `StokItemMutasi_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `StokItemMutasi` DROP FOREIGN KEY `StokItemMutasi_sumberHasilProduksiItemId_fkey`;

-- DropForeignKey
ALTER TABLE `StokItemMutasi` DROP FOREIGN KEY `StokItemMutasi_sumberOpnameBarisId_fkey`;

-- DropForeignKey
ALTER TABLE `StokItemMutasi` DROP FOREIGN KEY `StokItemMutasi_sumberPermintaanItemId_fkey`;

-- DropForeignKey
ALTER TABLE `StokItemMutasi` DROP FOREIGN KEY `StokItemMutasi_userId_fkey`;

-- DropForeignKey
ALTER TABLE `StokOpnameBaris` DROP FOREIGN KEY `StokOpnameBaris_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `StokOpnameBaris` DROP FOREIGN KEY `StokOpnameBaris_sesiId_fkey`;

-- DropForeignKey
ALTER TABLE `StokOpnameSesi` DROP FOREIGN KEY `StokOpnameSesi_userId_fkey`;

-- DropForeignKey
ALTER TABLE `WipReject` DROP FOREIGN KEY `WipReject_claimedById_fkey`;

-- DropForeignKey
ALTER TABLE `WipReject` DROP FOREIGN KEY `WipReject_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipReject` DROP FOREIGN KEY `WipReject_reasonId_fkey`;

-- DropForeignKey
ALTER TABLE `WipReject` DROP FOREIGN KEY `WipReject_recordedById_fkey`;

-- DropForeignKey
ALTER TABLE `WipReject` DROP FOREIGN KEY `WipReject_repairDivisionId_fkey`;

-- DropForeignKey
ALTER TABLE `WipReject` DROP FOREIGN KEY `WipReject_repairStageId_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectLot` DROP FOREIGN KEY `WipRejectLot_pemakaianMaterialItemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectLot` DROP FOREIGN KEY `WipRejectLot_rejectId_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectRepairAttempt` DROP FOREIGN KEY `WipRejectRepairAttempt_outputItemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectRepairAttempt` DROP FOREIGN KEY `WipRejectRepairAttempt_performedById_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectRepairAttempt` DROP FOREIGN KEY `WipRejectRepairAttempt_rejectId_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectRepairAttempt` DROP FOREIGN KEY `WipRejectRepairAttempt_reviewedById_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectRepairLot` DROP FOREIGN KEY `WipRejectRepairLot_attemptId_fkey`;

-- DropForeignKey
ALTER TABLE `WipRejectRepairLot` DROP FOREIGN KEY `WipRejectRepairLot_rejectLotId_fkey`;

-- DropForeignKey
ALTER TABLE `WipStocktakeLine` DROP FOREIGN KEY `WipStocktakeLine_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipStocktakeLine` DROP FOREIGN KEY `WipStocktakeLine_sessionId_fkey`;

-- DropForeignKey
ALTER TABLE `WipStocktakeSession` DROP FOREIGN KEY `WipStocktakeSession_countedById_fkey`;

-- DropForeignKey
ALTER TABLE `WipStocktakeSession` DROP FOREIGN KEY `WipStocktakeSession_locationId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransfer` DROP FOREIGN KEY `WipTransfer_approvedById_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransfer` DROP FOREIGN KEY `WipTransfer_divisiAsalId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransfer` DROP FOREIGN KEY `WipTransfer_divisiTujuanId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransfer` DROP FOREIGN KEY `WipTransfer_userId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransferAlokasi` DROP FOREIGN KEY `WipTransferAlokasi_pemakaianMaterialItemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransferAlokasi` DROP FOREIGN KEY `WipTransferAlokasi_transferItemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransferItem` DROP FOREIGN KEY `WipTransferItem_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransferItem` DROP FOREIGN KEY `WipTransferItem_pemakaianMaterialItemId_fkey`;

-- DropForeignKey
ALTER TABLE `WipTransferItem` DROP FOREIGN KEY `WipTransferItem_transferId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian` DROP FOREIGN KEY `hasil_produksi_harian_bomId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian` DROP FOREIGN KEY `hasil_produksi_harian_divisiId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian` DROP FOREIGN KEY `hasil_produksi_harian_orderId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian` DROP FOREIGN KEY `hasil_produksi_harian_productionWorkOrderId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian` DROP FOREIGN KEY `hasil_produksi_harian_routingStageId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian_item` DROP FOREIGN KEY `hasil_produksi_harian_item_hasilProduksiHarianId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian_item` DROP FOREIGN KEY `hasil_produksi_harian_item_itemId_fkey`;

-- DropForeignKey
ALTER TABLE `hasil_produksi_harian_item` DROP FOREIGN KEY `hasil_produksi_harian_item_productVariantId_fkey`;

-- DropIndex
DROP INDEX `Barang_hasilProduksiHarianItemId_fkey` ON `Barang`;

-- DropIndex
DROP INDEX `Barang_qualityInspectionLineId_idx` ON `Barang`;

-- DropIndex
DROP INDEX `Item_defaultInventoryLocationId_fkey` ON `Item`;

-- AlterTable
ALTER TABLE `Barang` DROP COLUMN `hasilProduksiHarianItemId`,
    DROP COLUMN `qualityInspectionLineId`;

-- AlterTable
ALTER TABLE `Item` DROP COLUMN `defaultInventoryLocationId`;

-- DropTable
DROP TABLE `CustomerShipment`;

-- DropTable
DROP TABLE `CustomerShipmentLine`;

-- DropTable
DROP TABLE `FinishedGoodsReceipt`;

-- DropTable
DROP TABLE `FinishedGoodsReceiptLine`;

-- DropTable
DROP TABLE `HasilProduksiPemakaian`;

-- DropTable
DROP TABLE `InventoryLocation`;

-- DropTable
DROP TABLE `InventoryMovement`;

-- DropTable
DROP TABLE `PemakaianMaterial`;

-- DropTable
DROP TABLE `PemakaianMaterialItem`;

-- DropTable
DROP TABLE `PermintaanBarang`;

-- DropTable
DROP TABLE `PermintaanBarangItem`;

-- DropTable
DROP TABLE `ProductionCapacity`;

-- DropTable
DROP TABLE `ProductionOrder`;

-- DropTable
DROP TABLE `ProductionOrderItem`;

-- DropTable
DROP TABLE `ProductionRealization`;

-- DropTable
DROP TABLE `ProductionRealizationStage`;

-- DropTable
DROP TABLE `ProductionRouting`;

-- DropTable
DROP TABLE `ProductionRoutingStage`;

-- DropTable
DROP TABLE `ProductionRoutingStageInput`;

-- DropTable
DROP TABLE `ProductionRoutingStageOutput`;

-- DropTable
DROP TABLE `ProductionScheduleAllocEdit`;

-- DropTable
DROP TABLE `ProductionScheduleTargetEdit`;

-- DropTable
DROP TABLE `ProductionWorkOrder`;

-- DropTable
DROP TABLE `ProduksiHarian`;

-- DropTable
DROP TABLE `ProduksiHarianItem`;

-- DropTable
DROP TABLE `QualityDefect`;

-- DropTable
DROP TABLE `QualityInspection`;

-- DropTable
DROP TABLE `QualityInspectionLine`;

-- DropTable
DROP TABLE `QualityRejectReason`;

-- DropTable
DROP TABLE `RepairAssignment`;

-- DropTable
DROP TABLE `RepairAttempt`;

-- DropTable
DROP TABLE `ShipmentReturn`;

-- DropTable
DROP TABLE `ShipmentReturnLine`;

-- DropTable
DROP TABLE `StockAdjustment`;

-- DropTable
DROP TABLE `StockBalance`;

-- DropTable
DROP TABLE `StokItemMutasi`;

-- DropTable
DROP TABLE `StokOpnameBaris`;

-- DropTable
DROP TABLE `StokOpnameSesi`;

-- DropTable
DROP TABLE `WipReject`;

-- DropTable
DROP TABLE `WipRejectLot`;

-- DropTable
DROP TABLE `WipRejectRepairAttempt`;

-- DropTable
DROP TABLE `WipRejectRepairLot`;

-- DropTable
DROP TABLE `WipStocktakeLine`;

-- DropTable
DROP TABLE `WipStocktakeSession`;

-- DropTable
DROP TABLE `WipTransfer`;

-- DropTable
DROP TABLE `WipTransferAlokasi`;

-- DropTable
DROP TABLE `WipTransferItem`;

-- DropTable
DROP TABLE `hasil_produksi_harian`;

-- DropTable
DROP TABLE `hasil_produksi_harian_item`;

