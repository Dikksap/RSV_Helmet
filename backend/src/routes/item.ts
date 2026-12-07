import { Router } from "express";
import {
  listItemsHandler,
  getItemDetail,
  createItemHandler,
  updateItemHandler,
  deleteItemHandler,
  bulkUpdateItemsHandler,
  deleteItemImageHandler,
  getItemImageHandler,
  uploadItemImageHandler,
} from "../controller/item/item.js";
import { authenticate, authorize, requirePermission } from "../middleware/auth.js";
import { receiveImage } from "../lib/imageStorage.js";

const router = Router();

// List + detail publik: dipakai dropdown form permintaan tanpa login.
router.get("/", listItemsHandler);
router.get("/:id/image", getItemImageHandler);
router.get("/:id", getItemDetail);

router.use(authenticate);

router.post("/", authorize, requirePermission("KELOLA_ITEM"), createItemHandler);
// Daftarkan sebelum "/:id" supaya "bulk" tidak dimakan param :id.
router.put("/bulk", authorize, requirePermission("KELOLA_ITEM"), bulkUpdateItemsHandler);
router.put("/:id", authorize, requirePermission("KELOLA_ITEM"), updateItemHandler);
router.delete("/:id", authorize, requirePermission("KELOLA_ITEM"), deleteItemHandler);
router.post("/:id/image", authorize, requirePermission("KELOLA_ITEM"), receiveImage, uploadItemImageHandler);
router.delete("/:id/image", authorize, requirePermission("KELOLA_ITEM"), deleteItemImageHandler);


export default router;
