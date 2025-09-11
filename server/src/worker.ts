import { Worker, Job } from "bullmq";
import * as dotenv from "dotenv";
dotenv.config();

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { prisma } from "./prismaClient";

import { CharacterTextSplitter } from "@langchain/textsplitters";
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { QdrantClient } from "@qdrant/js-client-rest";
import { Document as LCDocument } from "@langchain/core/documents";
import fs from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { s3 } from "./helper/s3Client";

type PdfJob = {
  documentId: string;
  s3Bucket: string;
  s3Key: string;
};

const queueName = "pdf-processing";
const collectionName = process.env.QDRANT_COLLECTION || "pdf_documents";
const concurrency = Number(process.env.WORKER_CONCURRENCY || 5);

const connection = {
  host: process.env.REDIS_HOST || "localhost",
  port: Number(process.env.REDIS_PORT || "6379"),
};

const qdrantClient = new QdrantClient({
  url: process.env.QDRANT_URL!,
  apiKey: process.env.QDRANT_API_KEY, // optional
});

const embeddings = new GoogleGenerativeAIEmbeddings({
  model: process.env.GOOGLE_EMBEDDING_MODEL || "gemini-embedding-001",
  apiKey: process.env.GOOGLE_API_KEY,
});

async function bodyToBuffer(body: any): Promise<Buffer> {
  // Works for Node Readable, Web ReadableStream, Uint8Array, Buffer
  if (!body) throw new Error("Empty S3 Body");
  const chunks: Buffer[] = [];
  if (body instanceof Readable || typeof body[Symbol.asyncIterator] === "function") {
    for await (const chunk of body as AsyncIterable<Uint8Array>) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    return Buffer.concat(chunks);
  }
  if (body instanceof Uint8Array) return Buffer.from(body);
  if (Buffer.isBuffer(body)) return body;
  throw new Error("Unsupported S3 Body type");
}

async function processPdfFromS3(job: Job<PdfJob>) {
  const { documentId, s3Bucket, s3Key } = job.data;

  if (!s3Bucket) {
    throw new Error("S3 bucket name is missing in the job data.");
  }

  const tmpPath = path.join("/tmp", `doc-${documentId}-${Date.now()}.pdf`);

  try {
    await job.updateProgress(5);

    // 1) Download from S3
    const s3Resp = await s3.send(new GetObjectCommand({ Bucket: s3Bucket, Key: s3Key }));
    const pdfBuffer = await bodyToBuffer(s3Resp.Body);
    await fs.writeFile(tmpPath, pdfBuffer);
    await job.updateProgress(15);

    // 2) Load and split
    // Using fs-based PDF loader to avoid extra web/pdf dependencies.
    const { PDFLoader } = await import("@langchain/community/document_loaders/fs/pdf");
    const loader = new PDFLoader(tmpPath);
    const pages = await loader.load();

    const splitter = new CharacterTextSplitter({
      chunkSize: Number(process.env.CHUNK_SIZE || 300),
      chunkOverlap: Number(process.env.CHUNK_OVERLAP || 0),
    });

    const splitDocs = await splitter.splitDocuments(pages);
    interface DocumentMetadata {
      documentId: string;
      s3Bucket: string;
      s3Key: string;
      chunkIndex: number;
      [key: string]: any; // To allow additional metadata fields
    }

    const docs: LCDocument[] = splitDocs.map((d: LCDocument, idx: number): LCDocument => {
      return new LCDocument({
      pageContent: d.pageContent,
      metadata: {
        ...(d.metadata as Record<string, any>),
        documentId,
        s3Bucket,
        s3Key,
        chunkIndex: idx,
      } as DocumentMetadata,
      });
    });
    await job.updateProgress(40);

    // 3) Upsert into Qdrant
    try {
      const store = await QdrantVectorStore.fromExistingCollection(embeddings, {
        collectionName,
        client: qdrantClient,
      });
      await store.addDocuments(docs);
    } catch (e) {
      // If collection doesn't exist yet, create it by using fromDocuments
      await QdrantVectorStore.fromDocuments(docs, embeddings, {
        collectionName,
        client: qdrantClient,
      });
    }
    await job.updateProgress(90);

    // 4) Mark as ready
    await prisma.document.update({
      where: { id: documentId },
      data: { status: "ready", error: null },
    });

    await job.updateProgress(100);
    return { ok: true, chunks: docs.length };
  } catch (err: any) {
    console.error(`Worker processing failed for document ${documentId}:`, err);
    await prisma.document.update({
      where: { id: documentId },
      data: {
        status: "error",
        error: err?.message || "Failed to process PDF",
      },
    });
    throw err;
  } finally {
    // Cleanup temp file
    try {
      await fs.unlink(tmpPath);
    } catch (_) {
      // ignore
    }
  }
}

const pdfProcessingWorker = new Worker<PdfJob>(queueName, processPdfFromS3, {
  concurrency,
  connection,
});

pdfProcessingWorker.on("completed", (job) => {
  console.log(`Job ${job.id} completed for document ${job.data.documentId}`);
});

pdfProcessingWorker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed: ${err.message}`);
});

console.log("PDF Processing Worker with S3 is running...");
