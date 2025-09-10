import { Worker, Job } from 'bullmq';
import * as dotenv from 'dotenv';
dotenv.config();
import { GoogleGenerativeAIEmbeddings } from "@langchain/google-genai";
import { QdrantVectorStore } from "@langchain/qdrant";
import { QdrantClient } from "@qdrant/js-client-rest";
import { Document } from "@langchain/core/documents";
import { CharacterTextSplitter } from "@langchain/textsplitters";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { prisma } from './prismaClient';

const pdfProcessingWorker = new Worker(
  'pdf-processing',
  async (job: Job) => {
    const { documentId, filePath } = job.data;
    console.log(`Processing job ${job.id} for document ${documentId}`);

    try {
      const loader = new PDFLoader(filePath);
      const documents = await loader.load();
      const textSplitter = new CharacterTextSplitter({ chunkSize: 300, chunkOverlap: 0 });
      const docs = await Promise.all(
        documents.map(async (doc) => textSplitter.splitText(doc.pageContent))
      );
      console.log(`Split into ${docs.length} chunks.`);

      const qdrantClient = new QdrantClient({ url: process.env.QDRANT_URL });
      const embeddings = new GoogleGenerativeAIEmbeddings({
        model: "gemini-embedding-001",
        apiKey: process.env.GOOGLE_API_KEY,
      });

      const vectorStore = QdrantVectorStore.fromExistingCollection(
        embeddings,
        {
          collectionName: 'pdf_documents',
          client: qdrantClient,
        }
      )
      const documentsWithMetadata = docs.flat().map((text, index) => new Document({
        pageContent: text,
        metadata: { documentId, chunkIndex: index },
      }));

      (await vectorStore).addDocuments(documentsWithMetadata);

      console.log(`Added ${documentsWithMetadata.length} documents to Qdrant for document ${documentId}`);

      // Update status to 'ready' in PostgreSQL
      await prisma.document.update({
        where: { id: documentId },
        data: { status: 'ready' },
      });
      console.log(`Document ${documentId} status updated to 'ready'.`);

    } catch (error: any) {
      console.error(`Job ${job.id} failed for document ${documentId}:`, error);
      // Update status to 'error' in PostgreSQL
      await prisma.document.update({
        where: { id: documentId },
        data: {
          status: 'error',
          error: error.message || 'Unknown error during processing',
        },
      });
      throw error; // Re-throw to mark job as failed in BullMQ
    }
  },
  {
    concurrency: 5,
    connection: {
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379', 10),
    },
  }
);

pdfProcessingWorker.on('completed', (job: Job) => {
  console.log(`Job with id ${job.id} has been completed`);
});

pdfProcessingWorker.on('failed', (job: Job | undefined, err: Error) => {
  console.error(`Job with id ${job?.id} has failed with error: ${err.message}`);
});

console.log('PDF Processing Worker is running...');
