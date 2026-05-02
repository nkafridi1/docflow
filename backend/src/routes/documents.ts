import { Router, Response } from "express";
import { authenticate, AuthRequest } from "../middleware/auth";
import prisma from "../lib/prisma";

const router = Router();

router.use(authenticate);

router.get("/", async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;

  const [owned, shared] = await Promise.all([
    prisma.document.findMany({
      where: { ownerId: userId },
      include: { owner: { select: { id: true, name: true, email: true } } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.documentShare.findMany({
      where: { userId },
      include: {
        document: {
          include: { owner: { select: { id: true, name: true, email: true } } },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  res.json({
    owned,
    shared: shared.map((s) => ({ ...s.document, permission: s.permission })),
  });
});

router.get("/:id", async (req: AuthRequest, res: Response): Promise<void> => {
  const id = String(req.params.id);
  const userId = req.userId!;

  const doc = await prisma.document.findUnique({
    where: { id },
    include: {
      owner: { select: { id: true, name: true, email: true } },
      shares: { include: { user: { select: { id: true, name: true, email: true } } } },
    },
  });

  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  const isOwner = doc.ownerId === userId;
  const share = (doc as any).shares?.find((s: any) => s.userId === userId);

  if (!isOwner && !share) {
    res.status(403).json({ error: "Access denied" });
    return;
  }

  res.json({ ...doc, isOwner, permission: isOwner ? "edit" : share?.permission });
});

router.post("/", async (req: AuthRequest, res: Response): Promise<void> => {
  const userId = req.userId!;
  const { title, content } = req.body;

  const doc = await prisma.document.create({
    data: {
      title: title ?? "Untitled Document",
      content: content ?? "",
      ownerId: userId,
    },
    include: { owner: { select: { id: true, name: true, email: true } } },
  });

  res.status(201).json(doc);
});

router.patch("/:id", async (req: AuthRequest, res: Response): Promise<void> => {
  const id = String(req.params.id);
  const userId = req.userId!;
  const { title, content } = req.body;

  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  const isOwner = doc.ownerId === userId;
  if (!isOwner) {
    const share = await prisma.documentShare.findUnique({
      where: { documentId_userId: { documentId: id, userId } },
    });
    if (!share || share.permission !== "edit") {
      res.status(403).json({ error: "Edit access required" });
      return;
    }
  }

  const updated = await prisma.document.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
    },
    include: { owner: { select: { id: true, name: true, email: true } } },
  });

  res.json(updated);
});

router.delete("/:id", async (req: AuthRequest, res: Response): Promise<void> => {
  const id = String(req.params.id);
  const userId = req.userId!;

  const doc = await prisma.document.findUnique({ where: { id } });
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  if (doc.ownerId !== userId) {
    res.status(403).json({ error: "Only the owner can delete this document" });
    return;
  }

  await prisma.document.delete({ where: { id } });
  res.status(204).send();
});

export default router;
