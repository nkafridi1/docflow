import api from "./client";
import type { User } from "./auth";

export interface Document {
  id: string;
  title: string;
  content: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
  owner: Pick<User, "id" | "name" | "email">;
  isOwner?: boolean;
  permission?: string;
}

export interface Share {
  id: string;
  documentId: string;
  userId: string;
  permission: "view" | "edit";
  user: Pick<User, "id" | "name" | "email">;
}

export async function listDocuments(): Promise<{ owned: Document[]; shared: Document[] }> {
  const { data } = await api.get("/documents");
  return data;
}

export async function getDocument(id: string): Promise<Document & { shares: Share[] }> {
  const { data } = await api.get(`/documents/${id}`);
  return data;
}

export async function createDocument(title?: string): Promise<Document> {
  const { data } = await api.post("/documents", { title });
  return data;
}

export async function updateDocument(id: string, fields: { title?: string; content?: string }): Promise<Document> {
  const { data } = await api.patch(`/documents/${id}`, fields);
  return data;
}

export async function deleteDocument(id: string): Promise<void> {
  await api.delete(`/documents/${id}`);
}

export async function shareDocument(documentId: string, email: string, permission: string): Promise<Share> {
  const { data } = await api.post(`/documents/${documentId}/share`, { email, permission });
  return data;
}

export async function removeShare(documentId: string, userId: string): Promise<void> {
  await api.delete(`/documents/${documentId}/share/${userId}`);
}

export async function getShares(documentId: string): Promise<Share[]> {
  const { data } = await api.get(`/documents/${documentId}/shares`);
  return data;
}

export async function uploadDocument(file: File): Promise<Document> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post("/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// Attachments

export interface Attachment {
  id: string;
  documentId: string;
  filename: string;
  mimeType: string;
  size: number;
  uploadedBy: string;
  createdAt: string;
}

export async function listAttachments(documentId: string): Promise<Attachment[]> {
  const { data } = await api.get(`/documents/${documentId}/attachments`);
  return data;
}

export async function uploadAttachment(documentId: string, file: File): Promise<Attachment> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post(`/documents/${documentId}/attachments`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export function getAttachmentDownloadUrl(documentId: string, attachId: string): string {
  const base = import.meta.env.VITE_API_URL ?? "http://localhost:3001/api";
  const token = localStorage.getItem("token") ?? "";
  // Return URL — caller triggers download via anchor with auth header workaround
  return `${base}/documents/${documentId}/attachments/${attachId}/download?token=${encodeURIComponent(token)}`;
}

export async function deleteAttachment(documentId: string, attachId: string): Promise<void> {
  await api.delete(`/documents/${documentId}/attachments/${attachId}`);
}

// Import content into an existing document
export async function importIntoDocument(documentId: string, file: File): Promise<Document> {
  const formData = new FormData();
  formData.append("file", file);
  const { data } = await api.post(`/documents/${documentId}/import`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}
