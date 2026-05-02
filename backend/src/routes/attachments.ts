import { Router, Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { v4 as uuidv4 } from "uuid";
import { authenticate, AuthRequest } from "../middleware/auth";
import prisma from "../lib/prisma";

const router = Router({ mergeParams: true });

const ATTACHMENT_DIR = path.join(__dirname, "../uploads/attachments");
if (!fs.existsSync(ATTACHMENT_DIR)) fs.mkdirSync(ATTACHMENT_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: ATTACHMENT_DIR,
  filename: (_req, _file, cb) => cb(null, uuidv4()),
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB per attachment
});

router.use(authenticate);

async function canAccessDoc(documentId: string, userId: string) {
  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) return { doc: null, canEdit: false };
  if (doc.ownerId === userId) return { doc, canEdit: true };
  const share = await prisma.documentShare.findUnique({
    where: { documentId_userId: { documentId, userId } },
  });
  return { doc: share ? doc : null, canEdit: share?.permission === "edit" };
}

// Upload an attachment associated with a document
router.post("/", upload.single("file"), async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);
  const userId = req.userId!;

  if (!req.file) {
    res.status(400).json({ error: "No file uploaded" });
    return;
  }

  const { doc, canEdit } = await canAccessDoc(documentId, userId);
  if (!doc) {
    fs.unlinkSync(req.file.path);
    res.status(404).json({ error: "Document not found or access denied" });
    return;
  }
  if (!canEdit) {
    fs.unlinkSync(req.file.path);
    res.status(403).json({ error: "Edit access required to add attachments" });
    return;
  }

  const attachment = await prisma.attachment.create({
    data: {
      documentId,
      filename: req.file.originalname,
      storedName: path.basename(req.file.path),
      mimeType: req.file.mimetype,
      size: req.file.size,
      uploadedBy: userId,
    },
  });

  res.status(201).json(attachment);
});

// List attachments for a document
router.get("/", async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);

  const { doc } = await canAccessDoc(documentId, req.userId!);
  if (!doc) {
    res.status(404).json({ error: "Document not found or access denied" });
    return;
  }

  const attachments = await prisma.attachment.findMany({
    where: { documentId },
    orderBy: { createdAt: "desc" },
  });

  res.json(attachments);
});

// Download an attachment (auth via Bearer header or ?token= query param)
router.get("/:attachId/download", async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);
  const attachId = String(req.params.attachId);

  const { doc } = await canAccessDoc(documentId, req.userId!);
  if (!doc) {
    res.status(404).json({ error: "Document not found or access denied" });
    return;
  }

  const attachment = await prisma.attachment.findFirst({
    where: { id: attachId, documentId },
  });
  if (!attachment) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  const filePath = path.join(ATTACHMENT_DIR, attachment.storedName);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "File no longer exists on server" });
    return;
  }

  res.download(filePath, attachment.filename);
});

// Delete an attachment (doc owner or uploader)
router.delete("/:attachId", async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);
  const attachId = String(req.params.attachId);
  const userId = req.userId!;

  const attachment = await prisma.attachment.findFirst({
    where: { id: attachId, documentId },
  });

  if (!attachment) {
    res.status(404).json({ error: "Attachment not found" });
    return;
  }

  const parentDoc = await prisma.document.findUnique({ where: { id: documentId } });
  const isDocOwner = parentDoc?.ownerId === userId;
  const isUploader = attachment.uploadedBy === userId;

  if (!isDocOwner && !isUploader) {
    res.status(403).json({ error: "Only the document owner or uploader can delete attachments" });
    return;
  }

  const filePath = path.join(ATTACHMENT_DIR, attachment.storedName);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  await prisma.attachment.delete({ where: { id: attachId } });
  res.status(204).send();
});

export default router;
