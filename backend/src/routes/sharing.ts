import { Router, Response } from "express";
import { authenticate, AuthRequest } from "../middleware/auth";
import prisma from "../lib/prisma";

const router = Router();

router.use(authenticate);

router.post("/:documentId/share", async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);
  const { email, permission = "view" } = req.body;
  const userId = req.userId!;

  if (!email) {
    res.status(400).json({ error: "email is required" });
    return;
  }

  if (!["view", "edit"].includes(permission)) {
    res.status(400).json({ error: "permission must be 'view' or 'edit'" });
    return;
  }

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  if (doc.ownerId !== userId) {
    res.status(403).json({ error: "Only the owner can share this document" });
    return;
  }

  const targetUser = await prisma.user.findUnique({ where: { email } });
  if (!targetUser) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (targetUser.id === userId) {
    res.status(400).json({ error: "Cannot share with yourself" });
    return;
  }

  const share = await prisma.documentShare.upsert({
    where: { documentId_userId: { documentId, userId: targetUser.id } },
    create: { documentId, userId: targetUser.id, permission },
    update: { permission },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  res.json(share);
});

router.delete("/:documentId/share/:shareUserId", async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);
  const shareUserId = String(req.params.shareUserId);
  const userId = req.userId!;

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  if (doc.ownerId !== userId) {
    res.status(403).json({ error: "Only the owner can manage sharing" });
    return;
  }

  await prisma.documentShare.deleteMany({
    where: { documentId, userId: shareUserId },
  });

  res.status(204).send();
});

router.get("/:documentId/shares", async (req: AuthRequest, res: Response): Promise<void> => {
  const documentId = String(req.params.documentId);
  const userId = req.userId!;

  const doc = await prisma.document.findUnique({ where: { id: documentId } });
  if (!doc) {
    res.status(404).json({ error: "Document not found" });
    return;
  }

  if (doc.ownerId !== userId) {
    res.status(403).json({ error: "Only the owner can view sharing settings" });
    return;
  }

  const shares = await prisma.documentShare.findMany({
    where: { documentId },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  res.json(shares);
});

export default router;
