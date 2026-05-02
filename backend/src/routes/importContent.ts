import { Router, Response } from "express";
import multer from "multer";
import path from "path";
import { authenticate, AuthRequest } from "../middleware/auth";
import prisma from "../lib/prisma";
import { parseTextToTiptapNodes } from "../lib/parseFileToTiptap";

const router = Router({ mergeParams: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".txt", ".md"].includes(ext)) cb(null, true);
    else cb(new Error("Only .txt and .md files are supported for import"));
  },
});

router.use(authenticate);

// Append parsed file content to an existing document
router.post("/", upload.single("file"), async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);
  const userId = req.userId!;

  if (!req.file) {
    res.status(400).json({ error: "No file uploaded. Supported types: .txt, .md" });
    return;
  }

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  const isOwner = doc.ownerId === userId;
  if (!isOwner) {
    const share = await prisma.documentShare.findUnique({
      where: { documentId_userId: { documentId, userId } },
    });
    if (!share || share.permission !== "edit") {
      res.status(403).json({ error: "Edit access required to import content" });
      return;
    }
  }

  const rawContent = req.file.buffer.toString("utf-8");
  const newNodes = parseTextToTiptapNodes(rawContent);

  let existingDoc: { type: string; content: any[] } = { type: "doc", content: [] };
  if (doc.content) {
    try {
      existingDoc = JSON.parse(doc.content);
    } catch {
      // leave as empty doc if unparseable
    }
  }

  const separator = {
    type: "paragraph",
    content: [
      { type: "text", text: `— imported from ${req.file.originalname} —`, marks: [{ type: "italic" }] },
    ],
  };

  const mergedContent = {
    type: "doc",
    content: [...(existingDoc.content ?? []), separator, ...newNodes],
  };

  const updated = await prisma.document.update({
    where: { id: documentId },
    data: { content: JSON.stringify(mergedContent) },
    include: { owner: { select: { id: true, name: true, email: true } } },
  });

  res.json(updated);
});

export default router;
