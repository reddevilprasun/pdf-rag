"use client"

import type React from "react"

import { useState, useRef, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Progress } from "@/components/ui/progress"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import {
  FileText,
  Upload,
  Send,
  User,
  Bot,
  MoreVertical,
  CheckCircle,
  Clock,
  AlertCircle,
  X,
  Trash2,
  Copy,
  RefreshCw,
  Lightbulb,
} from "lucide-react"

interface Document {
  id: string
  name: string
  status: "processing" | "ready" | "error"
  uploadedAt: Date
  size: number
  error?: string
}

interface Message {
  id: string
  content: string
  sender: "user" | "ai"
  timestamp: Date
  isTyping?: boolean
}

export default function Dashboard() {
  const [documents, setDocuments] = useState<Document[]>([
    {
      id: "1",
      name: "Annual Report 2024.pdf",
      status: "ready",
      uploadedAt: new Date("2024-01-15"),
      size: 2048000,
    },
    {
      id: "2",
      name: "Product Specifications.pdf",
      status: "processing",
      uploadedAt: new Date("2024-01-16"),
      size: 1536000,
    },
  ])

  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      content:
        "Hello! I can help you analyze and answer questions about your uploaded PDF documents. What would you like to know?",
      sender: "ai",
      timestamp: new Date(),
    },
  ])

  const [inputMessage, setInputMessage] = useState("")
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isDragOver, setIsDragOver] = useState(false)
  const [isAiTyping, setIsAiTyping] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const chatScrollRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const suggestedQuestions = [
    "What are the key findings in this document?",
    "Can you summarize the main points?",
    "What are the financial highlights?",
    "Are there any important dates or deadlines?",
  ]

  const validateFile = (file: File): string | null => {
    if (file.type !== "application/pdf") {
      return "Only PDF files are allowed"
    }
    if (file.size > 10 * 1024 * 1024) {
      return "File size must be less than 10MB"
    }
    return null
  }

  const handleFileUpload = (file: File) => {
    const error = validateFile(file)
    if (error) {
      setUploadError(error)
      return
    }

    setUploadError(null)
    setIsUploading(true)
    setUploadProgress(0)

    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval)
          setIsUploading(false)

          const newDoc: Document = {
            id: Date.now().toString(),
            name: file.name,
            status: "processing",
            uploadedAt: new Date(),
            size: file.size,
          }

          setDocuments((prev) => [...prev, newDoc])

          setTimeout(() => {
            setDocuments((prev) => prev.map((doc) => (doc.id === newDoc.id ? { ...doc, status: "ready" } : doc)))
          }, 3000)

          return 100
        }
        return prev + Math.random() * 15 + 5
      })
    }, 300)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleFileUpload(file)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)

    const files = Array.from(e.dataTransfer.files)
    if (files.length > 0) {
      handleFileUpload(files[0])
    }
  }

  const handleDeleteDocument = (docId: string) => {
    setDocuments((prev) => prev.filter((doc) => doc.id !== docId))
  }

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes"
    const k = 1024
    const sizes = ["Bytes", "KB", "MB", "GB"]
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Number.parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i]
  }

  const handleSendMessage = (e: React.FormEvent, messageText?: string) => {
    e.preventDefault()
    const textToSend = messageText || inputMessage
    if (!textToSend.trim()) return

    const userMessage: Message = {
      id: Date.now().toString(),
      content: textToSend,
      sender: "user",
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setInputMessage("")
    setIsAiTyping(true)

    setTimeout(
      () => {
        const responses = [
          "Based on the document analysis, I found several key insights. The document discusses important topics related to your query. Let me break down the main points for you...",
          "I've analyzed the relevant sections of your document. Here's what I discovered about your question...",
          "After reviewing the document content, I can provide you with the following information...",
          "The document contains valuable information about this topic. Here are the key findings...",
        ]

        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          content: responses[Math.floor(Math.random() * responses.length)],
          sender: "ai",
          timestamp: new Date(),
        }

        setIsAiTyping(false)
        setMessages((prev) => [...prev, aiMessage])
      },
      2000 + Math.random() * 1000,
    )
  }

  const copyToClipboard = (content: string) => {
    navigator.clipboard.writeText(content)
  }

  const handleSuggestedQuestion = (question: string) => {
    const fakeEvent = { preventDefault: () => {} } as React.FormEvent
    handleSendMessage(fakeEvent, question)
  }

  const getStatusIcon = (status: Document["status"]) => {
    switch (status) {
      case "ready":
        return <CheckCircle className="h-4 w-4 text-green-500" />
      case "processing":
        return <Clock className="h-4 w-4 text-yellow-500" />
      case "error":
        return <AlertCircle className="h-4 w-4 text-red-500" />
    }
  }

  const getStatusText = (status: Document["status"]) => {
    switch (status) {
      case "ready":
        return "Ready"
      case "processing":
        return "Processing"
      case "error":
        return "Error"
    }
  }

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
          <span className="text-xs text-muted-foreground ml-2">AI is thinking...</span>
        </div>
      </div>
    </div>
  )

  return (
    <div className="h-[90vh] flex flex-col bg-background">

      <div className="flex-1 flex overflow-hidden">
        <div className="w-[35%] border-r border-border bg-card/30 flex flex-col">
          <div className="p-6 border-b border-border">
            <h2 className="text-lg font-semibold mb-4">Upload Document</h2>

            <Card
              className={`border-2 border-dashed transition-all duration-200 ${
                isDragOver ? "border-primary bg-primary/5 scale-[1.02]" : "border-border hover:border-primary/50"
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
                    <Upload className={`h-6 w-6 transition-colors ${isDragOver ? "text-primary" : "text-primary"}`} />
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {isDragOver ? "Drop your PDF here" : "Drag & drop your PDF here"}
                    </p>
                    <p className="text-xs text-muted-foreground">or click to browse • Max 10MB</p>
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
                  <span>Analyzing document...</span>
                  <span>{Math.round(uploadProgress)}%</span>
                </div>
                <Progress value={uploadProgress} className="h-2" />
              </div>
            )}

            {uploadError && (
              <Alert className="mt-4 border-destructive/50 bg-destructive/10">
                <AlertCircle className="h-4 w-4 text-destructive" />
                <AlertDescription className="text-destructive">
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

          <div className="flex-1 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-medium text-muted-foreground">Documents ({documents.length})</h3>
            </div>
            <ScrollArea className="h-full">
              <div className="space-y-3">
                {documents.map((doc) => (
                  <Card key={doc.id} className="p-4 hover:bg-accent/50 transition-colors group">
                    <div className="flex items-start space-x-3">
                      <FileText className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate" title={doc.name}>
                          {doc.name}
                        </p>
                        <div className="flex items-center space-x-2 mt-1">
                          {getStatusIcon(doc.status)}
                          <span className="text-xs text-muted-foreground">{getStatusText(doc.status)}</span>
                          <span className="text-xs text-muted-foreground">• {formatFileSize(doc.size)}</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">{doc.uploadedAt.toLocaleDateString()}</p>
                      </div>
                      <div className="flex space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteDocument(doc.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                ))}

                {documents.length === 0 && (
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
          {messages.length === 1 && !isAiTyping ? (
            <div className="flex-1 flex items-center justify-center p-8">
              <div className="text-center space-y-6 max-w-lg">
                <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
                  <Bot className="h-8 w-8 text-primary" />
                </div>
                <div>
                  <h2 className="text-2xl font-semibold mb-2">Chat with Your Documents</h2>
                  <p className="text-muted-foreground mb-6">
                    Upload a PDF on the left to get started. I'll analyze it and answer any questions you have.
                  </p>

                  {documents.some((doc) => doc.status === "ready") && (
                    <div className="space-y-4">
                      <div className="flex items-center justify-center space-x-2 text-sm text-muted-foreground">
                        <Lightbulb className="h-4 w-4" />
                        <span>Try asking:</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2">
                        {suggestedQuestions.map((question, index) => (
                          <Button
                            key={index}
                            variant="outline"
                            size="sm"
                            className="text-left justify-start h-auto py-3 px-4 text-wrap bg-transparent"
                            onClick={() => handleSuggestedQuestion(question)}
                          >
                            {question}
                          </Button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <ScrollArea className="flex-1 p-6" ref={chatScrollRef}>
              <div className="space-y-6 max-w-4xl mx-auto">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.sender === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`flex items-start space-x-3 max-w-[85%] group ${
                        message.sender === "user" ? "flex-row-reverse space-x-reverse" : ""
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${
                          message.sender === "user"
                            ? "bg-primary text-primary-foreground"
                            : "bg-secondary text-secondary-foreground"
                        }`}
                      >
                        {message.sender === "user" ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div
                          className={`rounded-lg px-4 py-3 relative ${
                            message.sender === "user"
                              ? "bg-primary text-primary-foreground"
                              : "bg-card border border-border"
                          }`}
                        >
                          <p className="text-sm leading-relaxed text-pretty">{message.content}</p>
                          <div className="flex items-center justify-between mt-3">
                            <p
                              className={`text-xs ${
                                message.sender === "user" ? "text-primary-foreground/70" : "text-muted-foreground"
                              }`}
                            >
                              {message.timestamp.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </p>
                            <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => copyToClipboard(message.content)}
                              >
                                <Copy className="h-3 w-3" />
                              </Button>
                              {message.sender === "ai" && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  onClick={() => handleSuggestedQuestion("Can you elaborate on this?")}
                                >
                                  <RefreshCw className="h-3 w-3" />
                                </Button>
                              )}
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

                <div ref={messagesEndRef} />
              </div>
            </ScrollArea>
          )}

          <div className="border-t border-border p-6">
            <form onSubmit={handleSendMessage} className="space-y-4">
              <div className="flex space-x-4">
                <Input
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  placeholder="Ask a question about your document..."
                  className="flex-1"
                  disabled={isAiTyping}
                />
                <Button type="submit" disabled={!inputMessage.trim() || isAiTyping}>
                  <Send className="h-4 w-4" />
                </Button>
              </div>

              {documents.some((doc) => doc.status === "ready") && messages.length > 1 && (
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
              )}
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
