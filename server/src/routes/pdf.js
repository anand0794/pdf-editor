import { Router } from "express";
import multer from "multer";
import { randomUUID } from "crypto";
import path from "path";
import {
  uploadPdf,
  reorderPages,
  deletePageHandler,
} from "../controllers/pdf.js";

const storage = multer.diskStorage({
  destination: "uploads/",
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (_req, file, cb) => {
    cb(null, file.mimetype === "application/pdf");
  },
  limits: { fileSize: 50 * 1024 * 1024 },
});

const router = Router();

router.post("/upload", upload.single("pdf"), uploadPdf);
router.post("/reorder", reorderPages);
router.post("/delete-page", deletePageHandler);

export default router;
