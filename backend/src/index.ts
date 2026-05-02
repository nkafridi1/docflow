import "dotenv/config";
import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth";
import documentRoutes from "./routes/documents";
import sharingRoutes from "./routes/sharing";
import uploadRoutes from "./routes/upload";
import attachmentRoutes from "./routes/attachments";
import importRoutes from "./routes/importContent";

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:5173", credentials: true }));
app.use(express.json({ limit: "10mb" }));

app.get("/health", (_req, res) => res.json({ status: "ok" }));

app.use("/api/auth", authRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/documents", sharingRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/documents/:documentId/attachments", attachmentRoutes);
app.use("/api/documents/:documentId/import", importRoutes);

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: err.message ?? "Internal server error" });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
