import { Request, Response } from 'express';
import { Queue } from 'bullmq';
import fs from 'fs/promises';
import { QdrantClient } from '@qdrant/js-client-rest';
import { prisma } from '../../../prismaClient';
import path from 'path';
import crypto from 'crypto';
import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { s3 } from '../../../helper/s3Client';

const pdfProcessingQueue = new Queue('pdf-processing', {
  connection: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379', 10),
  },
});

const S3_BUCKET = process.env.S3_BUCKET!;
const S3_PREFIX = process.env.S3_PREFIX || 'uploads';

const makeS3Key = (userId: string, originalname: string) => {
  const ext = path.extname(originalname) || '.pdf';
  const base = path.basename(originalname, ext);
  const safeBase = base.replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 80);
  const uid = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
  return `${S3_PREFIX}/${userId}/${safeBase}-${uid}${ext}`;
};

const uploadPdf = async (req: Request, res: Response) => {
  if (!req.file) {
    return res
      .status(400)
      .json({ success: false, message: 'No file uploaded.' });
  }

  const {userId } = req.auth();
  if (!userId) {
    return res
      .status(401)
      .json({ success: false, message: 'User not authenticated.' });
  }

  try {
    const key = makeS3Key(userId, req.file.originalname);

    await s3.send(new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: key,
      Body: req.file.buffer,
      ContentType: req.file.mimetype || 'application/pdf',
    }));
    // Create document record in PostgreSQL
    const document = await prisma.document.create({
      data: {
        userId,
        name: req.file.originalname,
        size: req.file.size,
        path: key,
        status: 'processing',
      },
    });

    // Add job to the queue
    await pdfProcessingQueue.add('process-pdf', {
      documentId: document.id,
      s3Bucket: S3_BUCKET, // Ensure this is passed correctly
      s3Key: key,
    });

    res.status(202).json({
      success: true,
      message: 'File upload accepted and is being processed.',
      data: document,
    });
  } catch (error) {
    console.error('Error during file upload processing:', error);
    res
      .status(500)
      .json({ success: false, message: 'Server error during file upload.' });
  }
};

const getDocuments = async (req: Request, res: Response) => {
  const {userId} = req.auth();
  if (!userId) {
    return res
      .status(401)
      .json({ success: false, message: 'User not authenticated.' });
  }

  try {
    const documents = await prisma.document.findMany({
      where: { userId },
      orderBy: { uploadedAt: 'desc' },
    });
    res.status(200).json({ success: true, data: documents });
  } catch (error) {
    console.error('Error fetching documents:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to fetch documents.' });
  }
};

const deleteDocument = async (req: Request, res: Response) => {
  const {userId} = req.auth();
  const { id: documentId } = req.params;

  if (!userId) {
    return res
      .status(401)
      .json({ success: false, message: 'User not authenticated.' });
  }
  if (!documentId) {
    return res
      .status(400)
      .json({ success: false, message: 'Document ID is required.' });
  }

  try {
    const document = await prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document || document.userId !== userId) {
      return res
        .status(404)
        .json({
          success: false,
          message: 'Document not found or access denied.',
        });
    }

    // 1. Delete from Qdrant
    const qdrantClient = new QdrantClient({ url: process.env.QDRANT_URL });
    await qdrantClient.delete('pdf_documents', {
      filter: {
        must: [{ key: 'metadata.documentId', match: { value: documentId } }],
      },
    });

    // 2. Delete file from filesystem
    await fs
      .unlink(document.path)
      .catch((err) =>
        console.error(`Failed to delete file: ${document.path}`, err)
      );

    // 3. Delete from AWS S3
    try {
      await s3.send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: document.path }));
    } catch (e) {
      console.warn('S3 delete failed (continuing):', e);
    }

    // 4. Delete from PostgreSQL
    await prisma.document.delete({
      where: { id: documentId },
    });

    res
      .status(200)
      .json({ success: true, message: 'Document deleted successfully.' });
  } catch (error) {
    console.error('Error deleting document:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to delete document.' });
  }
};

export const PdfController = {
  uploadPdf,
  getDocuments,
  deleteDocument,
};
