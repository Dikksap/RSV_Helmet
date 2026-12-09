-- CreateTable
CREATE TABLE `ProductionOrder` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `nomor` VARCHAR(191) NOT NULL,
    `periode` VARCHAR(191) NOT NULL,
    `label` VARCHAR(191) NULL,
    `totalQty` INTEGER NOT NULL DEFAULT 0,
    `status` ENUM('DRAFT', 'RELEASED', 'IN_PROGRESS', 'COMPLETED', 'CLOSED', 'BATAL') NOT NULL DEFAULT 'DRAFT',
    `mulaiProduksi` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `ProductionOrder_nomor_key`(`nomor`),
    INDEX `ProductionOrder_periode_idx`(`periode`),
    INDEX `ProductionOrder_status_idx`(`status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductionOrderItem` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `variantId` INTEGER NOT NULL,
    `qty` INTEGER NOT NULL DEFAULT 0,
    `priority` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductionOrderItem_orderId_idx`(`orderId`),
    INDEX `ProductionOrderItem_variantId_idx`(`variantId`),
    UNIQUE INDEX `ProductionOrderItem_orderId_variantId_key`(`orderId`, `variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductionRealization` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `variantId` INTEGER NOT NULL,
    `tanggal` DATETIME(3) NOT NULL,
    `qty` INTEGER NOT NULL DEFAULT 0,
    `reject` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductionRealization_orderId_tanggal_idx`(`orderId`, `tanggal`),
    INDEX `ProductionRealization_variantId_fkey`(`variantId`),
    UNIQUE INDEX `ProductionRealization_orderId_variantId_tanggal_key`(`orderId`, `variantId`, `tanggal`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductionRealizationStage` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `tanggal` DATETIME(3) NOT NULL,
    `stage` VARCHAR(191) NOT NULL,
    `qty` INTEGER NOT NULL DEFAULT 0,
    `reject` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductionRealizationStage_orderId_tanggal_idx`(`orderId`, `tanggal`),
    UNIQUE INDEX `ProductionRealizationStage_orderId_tanggal_stage_key`(`orderId`, `tanggal`, `stage`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductionCapacity` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `stage` VARCHAR(191) NOT NULL,
    `kapasitasWeekday` INTEGER NOT NULL DEFAULT 0,
    `kapasitasSabtu` INTEGER NOT NULL DEFAULT 0,
    `mulai` DATETIME(3) NULL,
    `selesai` DATETIME(3) NULL,
    `hariKerja` INTEGER NOT NULL DEFAULT 0,
    `totalKapasitas` INTEGER NOT NULL DEFAULT 0,
    `catatan` VARCHAR(191) NULL,
    `urutan` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductionCapacity_orderId_idx`(`orderId`),
    UNIQUE INDEX `ProductionCapacity_orderId_stage_key`(`orderId`, `stage`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductionScheduleTargetEdit` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `tanggal` DATETIME(3) NOT NULL,
    `stage` VARCHAR(191) NOT NULL,
    `qty` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductionScheduleTargetEdit_orderId_tanggal_idx`(`orderId`, `tanggal`),
    UNIQUE INDEX `ProductionScheduleTargetEdit_orderId_tanggal_stage_key`(`orderId`, `tanggal`, `stage`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `ProductionScheduleAllocEdit` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `orderId` INTEGER NOT NULL,
    `variantId` INTEGER NOT NULL,
    `tanggal` DATETIME(3) NOT NULL,
    `qty` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `ProductionScheduleAllocEdit_orderId_tanggal_idx`(`orderId`, `tanggal`),
    INDEX `ProductionScheduleAllocEdit_variantId_fkey`(`variantId`),
    UNIQUE INDEX `ProductionScheduleAllocEdit_orderId_tanggal_variantId_key`(`orderId`, `tanggal`, `variantId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `ProductionOrderItem` ADD CONSTRAINT `ProductionOrderItem_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ProductionOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionOrderItem` ADD CONSTRAINT `ProductionOrderItem_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `ProductVariant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionRealization` ADD CONSTRAINT `ProductionRealization_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ProductionOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionRealization` ADD CONSTRAINT `ProductionRealization_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `ProductVariant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionRealizationStage` ADD CONSTRAINT `ProductionRealizationStage_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ProductionOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionCapacity` ADD CONSTRAINT `ProductionCapacity_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ProductionOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionScheduleTargetEdit` ADD CONSTRAINT `ProductionScheduleTargetEdit_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ProductionOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionScheduleAllocEdit` ADD CONSTRAINT `ProductionScheduleAllocEdit_orderId_fkey` FOREIGN KEY (`orderId`) REFERENCES `ProductionOrder`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `ProductionScheduleAllocEdit` ADD CONSTRAINT `ProductionScheduleAllocEdit_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `ProductVariant`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
