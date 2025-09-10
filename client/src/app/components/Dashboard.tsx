"use client";

import type React from "react";
import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@clerk/nextjs";
import {
  FileText,
  Upload,
  Send,
  User,
  Bot,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
  Trash2,
  Copy,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
// --- NEW: Import uuid for unique message IDs ---
import { v4 as uuidv4 } from "uuid";

interface Document {
  id: string;
  name: string;
  status: "processing" | "ready" | "error";
  uploadedAt: Date;
  size: number;
  error?: string;
}

interface Message {
  id: string;
  content: string;
  sender: "user" | "ai";
  timestamp: Date;
}

export default function Dashboard() {
  const { getToken, isSignedIn } = useAuth();
  const [documents, setDocuments] = useState<Document[]>([]);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "initial-ai-message",
      content:
        "Hello! Please select a document from the left to begin chatting.",
      sender: "ai",
      timestamp: new Date(),
    },
  ]);

  const [inputMessage, setInputMessage] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isAiTyping, setIsAiTyping] = useState(false);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const fetchDocuments = useCallback(async () => {
    if (!isSignedIn) return;
    const token = await getToken();
    if (!token) return;

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1/pdf/documents`,
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (!response.ok) throw new Error("Failed to fetch documents");
      const result = await response.json();
      const fetchedDocs = result.data
        .map((doc: any) => ({
          ...doc,
          size: parseInt(doc.size, 10),
          uploadedAt: new Date(doc.uploadedAt),
        }))
        .sort(
          (a: Document, b: Document) =>
            b.uploadedAt.getTime() - a.uploadedAt.getTime()
        );
      setDocuments(fetchedDocs);
    } catch (error) {
      console.error("Error fetching documents:", error);
    }
  }, [getToken, isSignedIn]);

  useEffect(() => {
    if (isSignedIn) {
      fetchDocuments();
    }
  }, [isSignedIn, fetchDocuments]);

  useEffect(() => {
    const processingDocs = documents.filter(
      (doc) => doc.status === "processing"
    );
    if (processingDocs.length === 0) return;

    const interval = setInterval(() => {
      fetchDocuments();
    }, 5000);

    return () => clearInterval(interval);
  }, [documents, fetchDocuments]);

  // --- CHANGE: Improved scroll-to-bottom logic ---
  const scrollToBottom = useCallback(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom, isAiTyping]);

  const suggestedQuestions = [
    "What are the key findings in this document?",
    "Can you summarize the main points?",
    "What are the financial highlights?",
    "Are there any important dates or deadlines?",
  ];

  const validateFile = (file: File): string | null => {
    if (file.type !== "application/pdf") {
      return "Only PDF files are allowed";
    }
    if (file.size > 10 * 1024 * 1024) {
      return "File size must be less than 10MB";
    }
    return null;
  };

  const handleFileUpload = async (file: File) => {
    const error = validateFile(file);
    if (error) {
      setUploadError(error);
      return;
    }
    const token = await getToken();
    if (!token) {
      setUploadError("You must be logged in to upload files.");
      return;
    }

    setUploadError(null);
    setIsUploading(true);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (event) => {
      if (event.lengthComputable) {
        const percentComplete = (event.loaded / event.total) * 100;
        setUploadProgress(percentComplete);
      }
    });

    xhr.addEventListener("load", () => {
      setIsUploading(false);
      if (xhr.status >= 200 && xhr.status < 300) {
        const response = JSON.parse(xhr.responseText);
        const newDocument: Document = {
          ...response.data,
          size: parseInt(response.data.size, 10),
          uploadedAt: new Date(response.data.uploadedAt),
        };
        setDocuments((prev) => [newDocument, ...prev]);
      } else {
        try {
          const response = JSON.parse(xhr.responseText);
          setUploadError(response.message || "An error occurred during upload");
        } catch {
          setUploadError("An error occurred during upload");
        }
      }
    });

    xhr.addEventListener("error", () => {
      setUploadError("An error occurred during upload");
      setIsUploading(false);
      setUploadProgress(0);
    });

    xhr.open(
      "POST",
      `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1/pdf/upload`
    );
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.send(formData);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileUpload(files[0]);
    }
  };

  const handleDeleteDocument = async (docId: string) => {
    if (selectedDocumentId === docId) {
      setSelectedDocumentId(null);
      setMessages([
        {
          id: "reset-message",
          content:
            "The selected document has been deleted. Please select another document.",
          sender: "ai",
          timestamp: new Date(),
        },
      ]);
    }

    const token = await getToken();
    if (!token) return;

    const originalDocuments = documents;
    setDocuments((prev) => prev.filter((doc) => doc.id !== docId));

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1/pdf/documents/${docId}`,
        {
          method: "DELETE",
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (!response.ok) {
        setDocuments(originalDocuments);
        throw new Error("Failed to delete document");
      }
    } catch (error) {
      console.error("Error deleting document:", error);
      setDocuments(originalDocuments);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return (
      Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
    );
  };

  // --- MAJOR CHANGE: Complete rewrite of handleSendMessage to fix all bugs ---
  const handleSendMessage = async (
    e: React.FormEvent,
    messageText?: string
  ) => {
    e.preventDefault();
    const textToSend = messageText || inputMessage;
    if (!textToSend.trim() || !selectedDocumentId) return;

    const token = await getToken();
    if (!token) return;

    // 1. Add user message to state
    const userMessage: Message = {
      id: uuidv4(),
      content: textToSend,
      sender: "user",
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);
    setInputMessage("");

    // 2. Show typing indicator immediately
    setIsAiTyping(true);

    try {
      const response = await fetch(
        `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/v1/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            message: textToSend,
            documentId: selectedDocumentId,
          }),
        }
      );

      if (!response.ok || !response.body) {
        const errorData = await response.json();
        throw new Error(
          errorData.message || "Failed to get response from server."
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let isFirstChunk = true;
      const aiMessageId = uuidv4();

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        const chunk = decoder.decode(value, { stream: true });

        if (isFirstChunk && chunk) {
          // 3. On first chunk, hide typing indicator and add the new AI message bubble
          setIsAiTyping(false);
          isFirstChunk = false;
          setMessages((prev) => [
            ...prev,
            {
              id: aiMessageId,
              content: chunk,
              sender: "ai",
              timestamp: new Date(),
            },
          ]);
        } else {
          // 4. For subsequent chunks, update the existing AI message
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === aiMessageId
                ? { ...msg, content: msg.content + chunk }
                : msg
            )
          );
        }
        // 5. Keep scrolling to the bottom as content streams in
        scrollToBottom();
      }
    } catch (error: any) {
      // Handle errors by adding an error message
      setIsAiTyping(false);
      setMessages((prev) => [
        ...prev,
        {
          id: uuidv4(),
          content: `Error: ${error.message}`,
          sender: "ai",
          timestamp: new Date(),
        },
      ]);
    }
  };

  const copyToClipboard = (content: string) => {
    navigator.clipboard.writeText(content);
  };

  const handleSuggestedQuestion = (question: string) => {
    const fakeEvent = { preventDefault: () => {} } as React.FormEvent;
    handleSendMessage(fakeEvent, question);
  };

  const getStatusIcon = (status: Document["status"]) => {
    switch (status) {
      case "ready":
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      case "processing":
        return <Clock className="h-4 w-4 text-yellow-500" />;
      case "error":
        return <AlertCircle className="h-4 w-4 text-red-500" />;
    }
  };

  const getStatusText = (status: Document["status"]) => {
    switch (status) {
      case "ready":
        return "Ready";
      case "processing":
        return "Processing";
      case "error":
        return "Error";
    }
  };

  const handleSelectDocument = (doc: Document) => {
    if (doc.status !== "ready") {
      return;
    }
    setSelectedDocumentId(doc.id);
    setMessages([
      {
        id: `new-chat-${doc.id}`,
        content: `You are now chatting with "${doc.name}". What would you like to know?`,
        sender: "ai",
        timestamp: new Date(),
      },
    ]);
  };

  const TypingIndicator = () => (
    <div className="flex items-start space-x-3">
      <div className="w-8 h-8 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center">
        <Bot className="h-4 w-4" />
      </div>
      <div className="bg-card border border-border rounded-lg px-4 py-3">
        <div className="flex items-center space-x-1">
          <div className="flex space-x-1">
            <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.3s]"></div>
            <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce [animation-delay:-0.15s]"></div>
            <div className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce"></div>
          </div>
          <span className="text-xs text-muted-foreground ml-2">
            AI is thinking...
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="h-[90vh] flex flex-col bg-background">
      <div className="flex-1 flex overflow-hidden">
        <div className="w-[35%] border-r border-border bg-card/30 flex flex-col">
          <div className="p-6 border-b border-border">
            <h2 className="text-lg font-semibold mb-4">Upload Document</h2>

            <Card
              className={`border-2 border-dashed transition-all duration-200 ${
                isDragOver
                  ? "border-primary bg-primary/5 scale-[1.02]"
                  : "border-border hover:border-primary/50"
              }`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <CardContent className="p-6">
                <div className="text-center space-y-4">
                  <div
                    className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                      isDragOver ? "bg-primary/20" : "bg-primary/10"
                    }`}
                  >
                    <Upload
                      className={`h-6 w-6 transition-colors ${
                        isDragOver ? "text-primary" : "text-primary"
                      }`}
                    />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {isDragOver
                        ? "Drop your PDF here"
                        : "Drag & drop your PDF here"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      or click to browse • Max 10MB
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf"
                    onChange={handleInputChange}
                    className="hidden"
                    id="file-upload"
                  />
                  <label htmlFor="file-upload">
                    <Button
                      variant="outline"
                      size="sm"
                      className="cursor-pointer bg-transparent"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {isUploading ? "Uploading..." : "Browse Files"}
                    </Button>
                  </label>
                </div>
              </CardContent>
            </Card>

            {isUploading && (
              <div className="mt-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span>Uploading file...</span>
                  <span>{Math.round(uploadProgress)}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2" />
              </div>
            )}

            {uploadError && (
              <Alert variant="destructive" className="mt-4">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  {uploadError}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-2 h-auto p-0 text-destructive hover:text-destructive"
                    onClick={() => setUploadError(null)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </AlertDescription>
              </Alert>
            )}
          </div>

          <div className="flex-1 p-6 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-muted-foreground">
                Documents ({documents.length})
              </h3>
              <Button
                
                variant="ghost"
                size="icon"
                onClick={fetchDocuments}
                className="h-8 w-8"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            <ScrollArea className="flex-grow">
              <div className="space-y-3">
                {documents.map((doc) => (
                  <Card
                    key={doc.id}
                    onClick={() => handleSelectDocument(doc)}
                    className={cn(
                      "p-4 transition-all group",
                      doc.status === "ready"
                        ? "cursor-pointer hover:bg-accent/50"
                        : "opacity-60 cursor-not-allowed",
                      selectedDocumentId === doc.id &&
                        "bg-primary/10 border-primary/50 ring-2 ring-primary/50"
                    )}
                  >
                    <div className="flex items-start space-x-3">
                      <FileText className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p
                          className="text-sm font-medium truncate"
                          title={doc.name}
                        >
                          {doc.name}
                        </p>
                        <div className="flex items-center space-x-2 mt-1">
                          {getStatusIcon(doc.status)}
                          <span className="text-xs text-muted-foreground">
                            {getStatusText(doc.status)}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            • {formatFileSize(doc.size)}
                          </span>
                        </div>
                        {doc.status === "error" && doc.error && (
                          <p
                            className="text-xs text-red-500 mt-1 truncate"
                            title={doc.error}
                          >
                            Error: {doc.error}
                          </p>
                        )}
                        <p className="text-xs text-muted-foreground mt-1">
                          {doc.uploadedAt.toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteDocument(doc.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}

                {documents.length === 0 && !isUploading && (
                  <div className="text-center py-8 text-muted-foreground">
                    <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No documents uploaded yet</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </div>
        </div>

        <div className="flex-1 flex flex-col">
          {!selectedDocumentId ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center space-y-6 max-w-lg">
                <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                  <Bot className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold mb-2">
                    Select a Document
                  </h2>
                  <p className="text-muted-foreground mb-6">
                    Please select a &#39;Ready&#39; document from the list on
                    the left to start a conversation.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Chat container */}
              <div className="flex-1 flex flex-col overflow-hidden">
                {/* Scrollable messages area */}
                <div
                  ref={messagesContainerRef}
                  className="flex-1 overflow-y-auto px-6 py-6"
                >
                  <div className="space-y-6 max-w-4xl mx-auto">
                    {messages.map((message) => (
                      <div
                        key={message.id}
                        className={`flex ${
                          message.sender === "user"
                            ? "justify-end"
                            : "justify-start"
                        }`}
                      >
                        <div
                          className={`flex items-start space-x-3 max-w-[85%] group ${
                            message.sender === "user"
                              ? "flex-row-reverse space-x-reverse"
                              : ""
                          }`}
                        >
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                              message.sender === "user"
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-secondary-foreground"
                            }`}
                          >
                            {message.sender === "user" ? (
                              <User className="h-4 w-4" />
                            ) : (
                              <Bot className="h-4 w-4" />
                            )}
                          </div>
                          <div className="flex-1 space-y-1">
                            <div
                              className={`rounded-lg px-4 py-3 relative ${
                                message.sender === "user"
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-card border border-border"
                              }`}
                            >
                              <div className="prose prose-sm dark:prose-invert max-w-none">
                                <ReactMarkdown
                                  remarkPlugins={[remarkGfm]}
                                  components={{
                                    a: ({ node, ...props }) => (
                                      <a
                                        {...props}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-primary hover:underline"
                                      />
                                    ),
                                  }}
                                >
                                  {message.content}
                                </ReactMarkdown>
                              </div>
                              <div className="flex items-center justify-between mt-3">
                                <p
                                  className={`text-xs ${
                                    message.sender === "user"
                                      ? "text-primary-foreground/70"
                                      : "text-muted-foreground"
                                  }`}
                                >
                                  {message.timestamp.toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                                <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6"
                                    onClick={() =>
                                      copyToClipboard(message.content)
                                    }
                                  >
                                    <Copy className="h-3 w-3" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {isAiTyping && (
                      <div className="flex justify-start">
                        <TypingIndicator />
                      </div>
                    )}
                  </div>
                </div>

                {/* Input area fixed at bottom */}
                <div className="border-t border-border p-6">
                  <form
                    onSubmit={handleSendMessage}
                    className="space-y-4"
                    autoComplete="off"
                  >
                    <div className="flex space-x-4">
                      <Input
                        value={inputMessage}
                        onChange={(e) => setInputMessage(e.target.value)}
                        placeholder="Ask a question about the selected document..."
                        className="flex-1"
                        disabled={isAiTyping || !selectedDocumentId}
                      />
                      <Button
                        type="submit"
                        disabled={
                          !inputMessage.trim() ||
                          isAiTyping ||
                          !selectedDocumentId
                        }
                      >
                        <Send className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {suggestedQuestions.slice(0, 2).map((question, index) => (
                        <Badge
                          key={index}
                          variant="secondary"
                          className="cursor-pointer hover:bg-secondary/80 transition-colors"
                          onClick={() => handleSuggestedQuestion(question)}
                        >
                          {question}
                        </Badge>
                      ))}
                    </div>
                  </form>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
