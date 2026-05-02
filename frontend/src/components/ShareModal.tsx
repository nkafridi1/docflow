import { useState, useEffect } from "react";
import { shareDocument, removeShare, getShares, type Share } from "../api/documents";

interface Props {
  documentId: string;
  onClose: () => void;
}

export default function ShareModal({ documentId, onClose }: Props) {
  const [email, setEmail] = useState("");
  const [permission, setPermission] = useState<"view" | "edit">("view");
  const [shares, setShares] = useState<Share[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    getShares(documentId).then(setShares).catch(() => {});
  }, [documentId]);

  async function handleShare() {
    if (!email.trim()) return;
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const share = await shareDocument(documentId, email.trim(), permission);
      setShares((prev) => {
        const existing = prev.findIndex((s) => s.userId === share.userId);
        if (existing >= 0) {
          const updated = [...prev];
          updated[existing] = share;
          return updated;
        }
        return [...prev, share];
      });
      setSuccess(`Shared with ${email}`);
      setEmail("");
    } catch (err: any) {
      setError(err.response?.data?.error ?? "Failed to share");
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove(userId: string, userName: string) {
    if (!confirm(`Remove ${userName}'s access?`)) return;
    await removeShare(documentId, userId);
    setShares((prev) => prev.filter((s) => s.userId !== userId));
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-semibold text-gray-900">Share document</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="p-6">
          <div className="flex gap-2 mb-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Add people by email"
              onKeyDown={(e) => e.key === "Enter" && handleShare()}
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
              value={permission}
              onChange={(e) => setPermission(e.target.value as "view" | "edit")}
              className="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="view">Can view</option>
              <option value="edit">Can edit</option>
            </select>
            <button
              onClick={handleShare}
              disabled={loading || !email.trim()}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              Share
            </button>
          </div>

          {error && <p className="text-sm text-red-600 mt-1">{error}</p>}
          {success && <p className="text-sm text-green-600 mt-1">{success}</p>}

          {shares.length > 0 && (
            <div className="mt-5">
              <p className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3">
                People with access
              </p>
              <div className="space-y-2">
                {shares.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center text-sm font-medium text-gray-600">
                        {s.user.name[0].toUpperCase()}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{s.user.name}</p>
                        <p className="text-xs text-gray-500">{s.user.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                        s.permission === "edit"
                          ? "bg-green-100 text-green-700"
                          : "bg-gray-100 text-gray-600"
                      }`}>
                        {s.permission === "edit" ? "Can edit" : "Can view"}
                      </span>
                      <button
                        onClick={() => handleRemove(s.userId, s.user.name)}
                        className="text-gray-300 hover:text-red-500 transition-colors"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
