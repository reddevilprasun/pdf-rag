import { Request, Response } from 'express';
import { prisma } from '../../../prismaClient';
import { QdrantClient } from '@qdrant/js-client-rest';
import {
  GoogleGenerativeAIEmbeddings,
  ChatGoogleGenerativeAI,
} from '@langchain/google-genai';
import { QdrantVectorStore } from '@langchain/qdrant';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { PromptTemplate } from '@langchain/core/prompts';
import {
  RunnableSequence,
  RunnablePassthrough,
} from '@langchain/core/runnables';
import { formatDocumentsAsString } from 'langchain/util/document';

const postMessage = async (req: Request, res: Response) => {
  const { userId } = req.auth();
  const { documentId, message } = req.body;

  if (!userId) {
    return res
      .status(401)
      .json({ success: false, message: 'User not authenticated.' });
  }

  if (!documentId || !message) {
    return res
      .status(400)
      .json({
        success: false,
        message: 'documentId and message are required.',
      });
  }

  try {
    // Verify document ownership
    const document = await prisma.document.findUnique({
      where: { id: documentId, userId },
    });

    if (!document) {
      return res
        .status(404)
        .json({ success: false, message: 'Document not found.' });
    }

    if (document.status !== 'ready') {
      return res
        .status(400)
        .json({
          success: false,
          message: 'Document is not ready for querying.',
        });
    }

    // Initialize Qdrant client and vector store
    const qdrantClient = new QdrantClient({ url: process.env.QDRANT_URL });
    const embeddings = new GoogleGenerativeAIEmbeddings({
      model: 'gemini-embedding-001',
      apiKey: process.env.GOOGLE_API_KEY,
    });

    const vectorStore = await QdrantVectorStore.fromExistingCollection(
      embeddings,
      {
        collectionName: 'pdf_documents',
        client: qdrantClient,
      }
    );

    // Retrieve relevant document chunks
    const retriever = vectorStore.asRetriever({
      filter: {
        must: [{ key: 'metadata.documentId', match: { value: documentId } }],
      },
      k: 5
    });

    // Define prompt template
    const promptTemplate = PromptTemplate.fromTemplate(
      `You are an intelligent assistant helping users with their questions about their PDF documents.
      Answer the user's QUESTION based on the CONTEXT provided below.
      If the context doesn't contain the answer, state that you couldn't find the information in the document. Do not make up information.
      
      CONTEXT:
      {context}
      
      QUESTION:
      {question}
      
      ANSWER:`
    );

    // Define retriever and model

    const model = new ChatGoogleGenerativeAI({
      model: 'gemini-2.5-flash',
      apiKey: process.env.GOOGLE_API_KEY,
    });

    // Create the RAG chain
    const ragChain = RunnableSequence.from([
      {
        context: retriever.pipe(formatDocumentsAsString),
        question: new RunnablePassthrough(),
      },
      promptTemplate,
      model,
      new StringOutputParser(),
    ]);

    const stream = await ragChain.stream(message);
    res.setHeader('Content-Type', 'text/plain');
    res.setHeader('Transfer-Encoding', 'chunked');

    for await (const chunk of stream) {
      res.write(chunk);
    }

    res.end();
  } catch (error) {
    console.error('Error processing chat message:', error);
    res
      .status(500)
      .json({ success: false, message: 'Failed to process message.' });
  }
};

export const ChatController = {
  postMessage,
};
