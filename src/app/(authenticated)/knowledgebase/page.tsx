"use client";

import { useState, useCallback, Fragment, useRef, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/lib/api";
import { useCurrentWorkspace } from "@/lib/use-workspace";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  chunkText,
  readFileContent,
  isSupportedFileType,
  getFileExtension,
  KNOWLEDGEBASE_CATEGORIES,
} from "@/lib/knowledgebase/chunking";
import type { Id } from "@/convex/_generated/dataModel";

const FILE_TYPE_ICONS: Record<string, string> = {
  pdf: "📄",
  txt: "📝",
  md: "📋",
  docx: "📝",
  csv: "📊",
  json: "🔧",
};

const STATUS_STYLES: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
  pending: { variant: "outline", label: "Pending" },
  processing: { variant: "secondary", label: "Processing" },
  completed: { variant: "default", label: "Completed" },
  failed: { variant: "destructive", label: "Failed" },
  unknown: { variant: "outline", label: "Unknown" },
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export default function KnowledgebasePage() {
  const { workspaceId, isLoading: isWorkspaceLoading } = useCurrentWorkspace();

  // Debounce timer for search
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, []);

  // Queries
  const documents = useQuery(
    api.knowledgebase.queries.getDocuments,
    workspaceId ? { workspaceId } : "skip",
  );
  const memoryStats = useQuery(
    api.memory.queries.getMemoryStats,
    workspaceId ? { workspaceId } : "skip",
  );

  // Mutations
  const deleteDocument = useMutation(api.knowledgebase.queries.deleteDocument);

  // Actions
  const uploadAndProcess = useAction(api.knowledgebase.actions.uploadAndProcess);

  // Local state
  const [selectedCategory, setSelectedCategory] = useState<string>("brand_guidelines");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{
    _id: string;
    content: string;
    source: string;
    category: string;
    score: number;
    createdAt: number;
  }> | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [expandedDocId, setExpandedDocId] = useState<Id<"knowledgebase"> | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<Id<"knowledgebase"> | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Get chunks for expanded document
  const expandedChunks = useQuery(
    api.knowledgebase.queries.getDocumentChunks,
    workspaceId && expandedDocId
      ? { workspaceId, documentId: expandedDocId }
      : "skip",
  );

  // Handle file upload
  const handleUpload = useCallback(async () => {
    if (!selectedFile || !workspaceId) return;

    if (selectedFile.size > MAX_FILE_SIZE) {
      setUploadError("File too large. Maximum size is 10MB.");
      return;
    }

    const ext = getFileExtension(selectedFile);
    if (ext === "pdf") {
      setUploadError("PDF parsing requires a server-side processing pipeline. Please convert to .txt or .md first, or use the API endpoint for PDF uploads.");
      return;
    }

    if (!isSupportedFileType(selectedFile)) {
      setUploadError(`Unsupported file type: .${ext}. Supported: .txt, .md`);
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    try {
      // Read and chunk the file client-side
      const text = await readFileContent(selectedFile);
      if (!text || text.trim().length === 0) {
        throw new Error("File appears to be empty");
      }

      const chunks = chunkText(text, 500, 100);
      if (chunks.length === 0) {
        throw new Error("No content chunks produced from file");
      }

      await uploadAndProcess({
        workspaceId,
        fileName: selectedFile.name,
        fileType: ext,
        category: selectedCategory,
        chunks,
      });

      // Reset form
      setSelectedFile(null);
      // Reset file input
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setIsUploading(false);
    }
  }, [selectedFile, workspaceId, selectedCategory, uploadAndProcess]);

  // Handle search
  const searchKnowledge = useAction(api.knowledgebase.actions.searchKnowledge);
  const performSearch = useCallback(async () => {
    if (!searchQuery.trim() || !workspaceId) return;
    setIsSearching(true);
    try {
      const result = await searchKnowledge({
        workspaceId,
        query: searchQuery.trim(),
        limit: 10,
      });
      setSearchResults(result.results);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, [searchQuery, workspaceId, searchKnowledge]);

  const debouncedSearch = useCallback(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    searchTimeoutRef.current = setTimeout(() => {
      performSearch();
    }, 300);
  }, [performSearch]);

  // Handle delete
  const handleDelete = useCallback(async () => {
    if (!deleteConfirmId || !workspaceId) return;
    setIsDeleting(true);
    try {
      await deleteDocument({ workspaceId, documentId: deleteConfirmId });
      setDeleteConfirmId(null);
      if (expandedDocId === deleteConfirmId) {
        setExpandedDocId(null);
      }
    } catch {
      // Error is shown via Convex reactive updates
    } finally {
      setIsDeleting(false);
    }
  }, [deleteConfirmId, workspaceId, deleteDocument, expandedDocId]);

  if (isWorkspaceLoading || documents === undefined) {
    return (
      <div className="p-6 space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Knowledgebase</h1>
          <p className="text-muted-foreground">Upload and manage brand documents for RAG-powered context</p>
        </div>
        <Card><CardContent className="py-8 text-center text-muted-foreground">Loading documents...</CardContent></Card>
      </div>
    );
  }

  const semanticCount = memoryStats?.semantic.total ?? 0;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Knowledgebase</h1>
        <p className="text-muted-foreground">
          Upload and manage brand documents for RAG-powered context
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Documents</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{documents?.length ?? 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Memory Entries</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{semanticCount}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Processing Status</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {documents?.filter((d: { processingStatus?: string }) => d.processingStatus === "completed").length ?? 0}
              <span className="text-sm font-normal text-muted-foreground ml-1">completed</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle>Upload Document</CardTitle>
          <CardDescription>
            Upload .txt or .md files. Content will be chunked, PII-scrubbed, and embedded for semantic search.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="text-sm font-medium mb-1.5 block">File</label>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md"
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  setSelectedFile(file);
                  setUploadError(null);
                }}
                className="block w-full text-sm text-muted-foreground file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-sm file:font-medium file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 file:cursor-pointer cursor-pointer"
              />
              {selectedFile && (
                <p className="text-xs text-muted-foreground mt-1">
                  {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                </p>
              )}
            </div>
            <div className="w-full sm:w-48">
              <label className="text-sm font-medium mb-1.5 block">Category</label>
              <Select
                value={selectedCategory}
                onValueChange={(val) => setSelectedCategory(val ?? "")}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {KNOWLEDGEBASE_CATEGORIES.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              onClick={handleUpload}
              disabled={!selectedFile || isUploading}
            >
              {isUploading ? "Processing..." : "Upload & Embed"}
            </Button>
          </div>
          {uploadError && (
            <p className="text-sm text-destructive">{uploadError}</p>
          )}
        </CardContent>
      </Card>

      {/* Search Section */}
      <Card>
        <CardHeader>
          <CardTitle>Search Knowledge</CardTitle>
          <CardDescription>Search across all knowledgebase content using semantic similarity</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="Search knowledge base..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") debouncedSearch();
              }}
              className="flex-1"
            />
            <Button onClick={debouncedSearch} disabled={isSearching || !searchQuery.trim()}>
              {isSearching ? "Searching..." : "Search"}
            </Button>
          </div>
          {searchResults !== null && (
            <div className="space-y-3">
              {searchResults.length === 0 ? (
                <p className="text-sm text-muted-foreground">No results found.</p>
              ) : (
                searchResults.map((result) => (
                  <div key={result._id} className="rounded-lg border p-3 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{result.category}</Badge>
                      <span className="text-xs text-muted-foreground">
                        Score: {(result.score * 100).toFixed(1)}%
                      </span>
                    </div>
                    <p className="text-sm line-clamp-3">{result.content}</p>
                    <p className="text-xs text-muted-foreground">
                      Source: {result.source}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Documents Table */}
      <Card>
        <CardHeader>
          <CardTitle>Documents</CardTitle>
          <CardDescription>Uploaded reference materials. Click a document to view its chunks.</CardDescription>
        </CardHeader>
        <CardContent>
          {!documents || documents.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-muted-foreground mb-2">No documents uploaded yet.</p>
              <p className="text-sm text-muted-foreground">
                Upload brand guidelines, style guides, or reference materials to give pods deeper context.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Chunks</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Uploaded</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((doc: { _id: string; processingStatus?: string; fileType: string; fileName: string; category?: string; chunkCount?: number; uploadedAt: number }) => {
                  const status = STATUS_STYLES[doc.processingStatus ?? "unknown"] ?? STATUS_STYLES.unknown;
                  const isExpanded = expandedDocId === doc._id;

                  return (
                    <Fragment key={doc._id}>
                      <TableRow
                        className="cursor-pointer"
                        onClick={() => setExpandedDocId(isExpanded ? null : doc._id)}
                      >
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-lg">
                              {FILE_TYPE_ICONS[doc.fileType] ?? "📎"}
                            </span>
                            <div>
                              <p className="font-medium text-sm">{doc.fileName}</p>
                              <p className="text-xs text-muted-foreground">{doc.fileType}</p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="text-xs">
                            {doc.category ?? "other"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-sm">{doc.chunkCount ?? 0}</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={status.variant} className="text-xs">
                            {status.label}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <span className="text-xs text-muted-foreground">
                            {new Date(doc.uploadedAt).toLocaleDateString()}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          <Dialog>
                            <DialogTrigger
                              render={
                                <Button
                                  variant="destructive"
                                  size="xs"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setDeleteConfirmId(doc._id);
                                  }}
                                >
                                  Delete
                                </Button>
                              }
                            />
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Delete Document</DialogTitle>
                                <DialogDescription>
                                  Are you sure you want to delete &ldquo;{doc.fileName}&rdquo;? This will also remove all {doc.chunkCount ?? 0} embedded chunks. This action cannot be undone.
                                </DialogDescription>
                              </DialogHeader>
                              <DialogFooter>
                                <DialogClose
                                  render={
                                    <Button
                                      variant="outline"
                                      onClick={() => setDeleteConfirmId(null)}
                                    >
                                      Cancel
                                    </Button>
                                  }
                                />
                                <Button
                                  variant="destructive"
                                  onClick={handleDelete}
                                  disabled={isDeleting}
                                >
                                  {isDeleting ? "Deleting..." : "Delete"}
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </TableCell>
                      </TableRow>

                      {/* Expanded chunks view */}
                      {isExpanded && (
                        <TableRow key={`${doc._id}-chunks`}>
                          <TableCell colSpan={6} className="bg-muted/30">
                            <div className="py-3 space-y-2">
                              <p className="text-sm font-medium">
                                Chunks ({expandedChunks?.length ?? 0} total)
                              </p>
                              {expandedChunks === undefined ? (
                                <p className="text-xs text-muted-foreground">Loading chunks...</p>
                              ) : expandedChunks.length === 0 ? (
                                <p className="text-xs text-muted-foreground">No chunks found.</p>
                              ) : (
                                <div className="space-y-2 max-h-64 overflow-y-auto">
                                  {expandedChunks.map((chunk: { _id: string; needsReembedding?: boolean; content: string }, idx: number) => (
                                    <div
                                      key={chunk._id}
                                      className="rounded-md border bg-background p-2 text-xs"
                                    >
                                      <div className="flex items-center gap-2 mb-1">
                                        <Badge variant="secondary" className="text-xs">
                                          Chunk {idx + 1}
                                        </Badge>
                                        {chunk.needsReembedding && (
                                          <Badge variant="destructive" className="text-xs">
                                            Needs Re-embedding
                                          </Badge>
                                        )}
                                      </div>
                                      <p className="line-clamp-3 text-muted-foreground">
                                        {chunk.content}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}