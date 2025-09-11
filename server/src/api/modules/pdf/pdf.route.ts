import express from 'express';
import multer from 'multer';
import { PdfController } from './pdf.controller';
import { requireAuth } from '@clerk/express'

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

const router = express.Router();

// The field name 'file' should match the FormData key from your frontend
router.post('/upload', requireAuth(), upload.single('file'), PdfController.uploadPdf);
router.get('/documents', requireAuth(), PdfController.getDocuments);
router.delete('/documents/:id', requireAuth(), PdfController.deleteDocument);

export const PdfRoutes = router;