import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export interface AuthRequest extends Request {
  userId?: string;
}

export function authenticate(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  // Accept token from Authorization header or ?token= query param (for download links)
  const header = req.headers.authorization;
  const queryToken = typeof req.query.token === "string" ? req.query.token : null;
  const rawToken = header?.startsWith("Bearer ") ? header.slice(7) : queryToken;

  if (!rawToken) {
    res.status(401).json({ error: "Missing or invalid authorization header" });
    return;
  }

  const token = rawToken;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string };
    req.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
