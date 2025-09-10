import express from 'express';
import multer from 'multer';
import { PdfController } from './pdf.controller';
import fs from 'fs';
import path from 'path';
import { requireAuth } from '@clerk/express'

const uploadDir = 'uploads/';
// Ensure the upload directory exists
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const extension = path.extname(file.originalname);
    cb(null, file.fieldname + '-' + uniqueSuffix + extension);
  },
});

const upload = multer({ storage: storage });

const router = express.Router();

// The field name 'file' should match the FormData key from your frontend
router.post('/upload', requireAuth(), upload.single('file'), PdfController.uploadPdf);
router.get('/documents', requireAuth(), PdfController.getDocuments);
router.delete('/documents/:id', requireAuth(), PdfController.deleteDocument);

export const PdfRoutes = router;