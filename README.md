# **PDF-RAG (PDF Retrieval-Augmented Generation)**

PDF-RAG is a full-stack application that allows users to upload PDF documents, process them for embeddings, and retrieve relevant information using a Retrieval-Augmented Generation (RAG) approach. The backend leverages AWS S3 for file storage, Qdrant for vector storage, and Clerk for user authentication. The frontend is built with Next.js.

---

## **Features**
- **PDF Upload**: Upload PDF files to AWS S3 for processing.
- **Document Processing**: Extract text from PDFs, split into chunks, and generate embeddings using Google Gemini.
- **Vector Search**: Store embeddings in Qdrant for fast retrieval.
- **RAG-based Chat**: Ask questions about uploaded PDFs and get context-aware answers.
- **Authentication**: Secure user authentication with Clerk.
- **Scalable Architecture**: Dockerized services for easy deployment.

---

## **Tech Stack**
- **Frontend**: Next.js, TypeScript
- **Backend**: Node.js, Express, TypeScript
- **Database**: PostgreSQL
- **Vector Database**: Qdrant
- **File Storage**: AWS S3
- **Queue**: BullMQ with Redis
- **Embeddings**: Google Gemini
- **Authentication**: Clerk
- **Containerization**: Docker, Docker Compose

---

## **Prerequisites**
Before running the project, ensure you have the following installed:
- **Node.js** (v18+)
- **pnpm** (v8+)
- **Docker** and **Docker Compose**
- AWS credentials with access to S3
- Clerk API keys
- Google API key for embeddings

---

## **Environment Variables**
### **Frontend (`client/.env`)**
```properties
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=your-clerk-publishable-key
NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up
NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in
NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL=/
NEXT_PUBLIC_BACKEND_URL=http://localhost:8000
```

### **Backend (`server/.env`)**
```properties
NODE_ENV=development
PORT=8000
CLERK_PUBLISHABLE_KEY=your-clerk-publishable-key
CLERK_SECRET_KEY=your-clerk-secret-key
CLERK_FRONTEND_API=your-clerk-frontend-api-url
QDRANT_URL=http://qdrant:6333
QDRANT_COLLECTION=pdf_documents
WORKER_CONCURRENCY=2
CHUNK_SIZE=1000
CHUNK_OVERLAP=200
GOOGLE_API_KEY=your-google-api-key
DATABASE_URL=postgresql://postgres:postgres@postgres:5432/pdf_rag?schema=public
REDIS_HOST=redis
REDIS_PORT=6379
AWS_REGION=your-aws-region
AWS_ACCESS_KEY_ID=your-aws-access-key-id
AWS_SECRET_ACCESS_KEY=your-aws-secret-access-key
S3_BUCKET=your-s3-bucket-name
```

---

## **Getting Started**

### **1. Clone the Repository**
```bash
git clone https://github.com/your-username/pdf-rag.git
cd pdf-rag
```

### **2. Install Dependencies**
#### **Frontend**
```bash
cd client
pnpm install
```

#### **Backend**
```bash
cd ../server
pnpm install
```

### **3. Set Up Environment Variables**
- Copy the example environment files and fill in the required values:
```bash
cp client/.env.example client/.env
cp server/.env.example server/.env
```

### **4. Start the Application**
#### **Using Docker Compose**
```bash
docker compose up --build
```

#### **Without Docker**
- **Start PostgreSQL, Redis, and Qdrant**:
  - Use Docker to start the required services:
    ```bash
    docker run -d --name postgres -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pdf_rag -p 5432:5432 postgres:16-alpine
    docker run -d --name redis -p 6379:6379 redis:7-alpine
    docker run -d --name qdrant -p 6333:6333 qdrant/qdrant:v1.12.4
    ```

- **Start the Backend**:
  ```bash
  cd server
  pnpm run dev
  ```

- **Start the Frontend**:
  ```bash
  cd ../client
  pnpm run dev
  ```

---

## **Usage**

### **1. Upload a PDF**
- Navigate to the frontend at [http://localhost:3000](http://localhost:3000).
- Log in or sign up using Clerk.
- Upload a PDF file.

### **2. Ask Questions**
- Once the PDF is processed, ask questions about the document, and the system will retrieve relevant chunks and generate answers.

### **3. Manage Documents**
- View uploaded documents and delete them if needed. Deleting a document removes it from S3, Qdrant, and the database.

---

## **Project Structure**
```
pdf-rag/
├── client/                # Frontend (Next.js)
│   ├── pages/             # Pages and routes
│   ├── components/        # Reusable components
│   └── public/            # Static assets
├── server/                # Backend (Node.js, Express)
│   ├── src/
│   │   ├── api/           # API modules
│   │   ├── worker.ts      # BullMQ worker
│   │   └── prismaClient.ts # Prisma client
│   └── prisma/            # Prisma schema
├── docker-compose.yml     # Docker Compose configuration
└── README.md              # Project documentation
```

---

## **API Endpoints**

### **PDF API**
- **POST** `/api/v1/pdf/upload`: Upload a PDF file.
- **GET** `/api/v1/pdf/documents`: Get all documents for the authenticated user.
- **DELETE** `/api/v1/pdf/documents/:id`: Delete a document.

### **Chat API**
- **POST** `/api/v1/chat/query`: Ask a question about a document.

---

## **Troubleshooting**

### **Common Issues**
1. **Qdrant Connection Error**:
   - Ensure the `QDRANT_URL` is correct and the Qdrant service is running.
   - Check Qdrant health:
     ```bash
     curl http://localhost:6333/healthz
     ```

2. **AWS S3 Upload Issues**:
   - Verify your AWS credentials and S3 bucket configuration in the `.env` file.

3. **Database Connection Issues**:
   - Ensure PostgreSQL is running and the `DATABASE_URL` is correct.

---

## **Contributing**
Contributions are welcome! Feel free to open issues or submit pull requests.

---

## **License**
This project is licensed under the [MIT License](LICENSE).
