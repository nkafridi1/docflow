import { Router, Response } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import { authenticate, AuthRequest } from "../middleware/auth";
import prisma from "../lib/prisma";
import { parseTextToTiptapNodes } from "../lib/parseFileToTiptap";

const router = Router();

const storage = multer.diskStorage({
  destination: path.join(__dirname, "../uploads"),
  filename: (_req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if ([".txt", ".md"].includes(ext)) cb(null, true);
    else cb(new Error("Only .txt and .md files are supported"));
  },
});

router.use(authenticate);

// Create a brand-new document from an uploaded file
router.post("/", upload.single("file"), async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "No file uploaded. Supported types: .txt, .md" });
    return;
  }

  const rawContent = fs.readFileSync(req.file.path, "utf-8");
  const title = path.parse(req.file.originalname).name;
  const nodes = parseTextToTiptapNodes(rawContent);

  const doc = await prisma.document.create({
    data: {
      title,
      content: JSON.stringify({ type: "doc", content: nodes }),
      ownerId: req.userId!,
    },
    include: { owner: { select: { id: true, name: true, email: true } } },
  });

  fs.unlinkSync(req.file.path);
  res.status(201).json(doc);
});

export default router;
