import { useState, useEffect, useRef } from "react";
import {
  listAttachments,
  uploadAttachment,
  deleteAttachment,
  getAttachmentDownloadUrl,
  type Attachment,
} from "../api/documents";
import { useAuth } from "../context/AuthContext";

interface Props {
  documentId: string;
  canEdit: boolean;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith("image/"))
    return (
      <svg className="w-4 h-4 text-purple-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    );
  if (mimeType === "application/pdf")
    return (
      <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    );
  if (mimeType.startsWith("text/"))
    return (
      <svg className="w-4 h-4 text-blue-500 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    );
  return (
    <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
    </svg>
  );
}

export default function AttachmentsPanel({ documentId, canEdit }: Props) {
  const { user } = useAuth();
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listAttachments(documentId).then(setAttachments).catch(() => {});
  }, [documentId]);

  // Upload multiple files sequentially
  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    setError("");
    setUploading(true);
    setUploadProgress({ done: 0, total: files.length });

    const added: Attachment[] = [];
    const errors: string[] = [];

    for (let i = 0; i < files.length; i++) {
      try {
        const attachment = await uploadAttachment(documentId, files[i]);
        added.push(attachment);
      } catch (err: any) {
        errors.push(`${files[i].name}: ${err.response?.data?.error ?? "upload failed"}`);
      }
      setUploadProgress({ done: i + 1, total: files.length });
    }

    setAttachments((prev) => [...added, ...prev]);
    if (errors.length) setError(errors.join(" · "));
    setUploading(false);
    setUploadProgress(null);
    e.target.value = "";
  }

  // Delete a single attachment
  async function handleDeleteOne(id: string) {
    await deleteAttachment(documentId, id);
    setAttachments((prev) => prev.filter((a) => a.id !== id));
    setSelected((prev) => { const next = new Set(prev); next.delete(id); return next; });
  }

  // Delete all selected attachments
  async function handleDeleteSelected() {
    const ids = Array.from(selected);
    if (!ids.length) return;
    if (!confirm(`Delete ${ids.length} attachment${ids.length > 1 ? "s" : ""}? This cannot be undone.`)) return;
    setDeleting(true);
    setError("");
    const errors: string[] = [];
    for (const id of ids) {
      try {
        await deleteAttachment(documentId, id);
      } catch {
        const name = attachments.find((a) => a.id === id)?.filename ?? id;
        errors.push(name);
      }
    }
    setAttachments((prev) => prev.filter((a) => !ids.includes(a.id) || errors.some((e) => e === a.filename)));
    setSelected(new Set());
    if (errors.length) setError(`Failed to delete: ${errors.join(", ")}`);
    setDeleting(false);
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleSelectAll() {
    const deletable = attachments.filter((a) => canEdit || a.uploadedBy === user?.id);
    if (selected.size === deletable.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(deletable.map((a) => a.id)));
    }
  }

  const deletableAttachments = attachments.filter((a) => canEdit || a.uploadedBy === user?.id);
  const allSelected = deletableAttachments.length > 0 && selected.size === deletableAttachments.length;

  return (
    <div className="border-t border-gray-200 bg-gray-50 px-6 py-4">
      <div className="max-w-3xl mx-auto">

        {/* Header row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            {/* Select-all checkbox — only shown when there are deletable items */}
            {deletableAttachments.length > 0 && (
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleSelectAll}
                className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 cursor-pointer"
                title="Select all"
              />
            )}
            <h3 className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
              <svg className="w-4 h-4 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
              </svg>
              Attachments
              {attachments.length > 0 && (
                <span className="text-xs text-gray-400">({attachments.length})</span>
              )}
            </h3>
          </div>

          <div className="flex items-center gap-3">
            {/* Delete selected button */}
            {selected.size > 0 && (
              <button
                onClick={handleDeleteSelected}
                disabled={deleting}
                className="flex items-center gap-1 text-xs text-red-600 hover:text-red-700 font-medium disabled:opacity-50"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
                {deleting ? "Deleting…" : `Delete selected (${selected.size})`}
              </button>
            )}

            {/* Attach file button */}
            {canEdit && (
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                {uploading && uploadProgress
                  ? `Uploading ${uploadProgress.done}/${uploadProgress.total}…`
                  : "Attach files"}
              </button>
            )}
            {/* multiple allows selecting several files at once */}
            <input ref={fileRef} type="file" multiple className="hidden" onChange={handleUpload} />
          </div>
        </div>

        {error && <p className="text-xs text-red-600 mb-2">{error}</p>}

        {attachments.length === 0 ? (
          <p className="text-xs text-gray-400 italic">
            {canEdit
              ? "No attachments yet — click “Attach files” to add one or more."
              : "No attachments."}
          </p>
        ) : (
          <div className="flex flex-col gap-1">
            {attachments.map((a) => {
              const canDelete = canEdit || a.uploadedBy === user?.id;
              const isSelected = selected.has(a.id);

              return (
                <div
                  key={a.id}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 border transition-colors ${
                    isSelected
                      ? "bg-blue-50 border-blue-200"
                      : "bg-white border-gray-200 hover:border-gray-300"
                  }`}
                >
                  {/* Checkbox */}
                  {canDelete && (
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(a.id)}
                      className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 cursor-pointer flex-shrink-0"
                    />
                  )}

                  <FileIcon mimeType={a.mimeType} />

                  {/* Filename — clicking downloads */}
                  <a
                    href={getAttachmentDownloadUrl(documentId, a.id)}
                    download={a.filename}
                    className="text-xs text-gray-800 hover:text-blue-600 font-medium flex-1 truncate"
                    title={`${a.filename} (${formatSize(a.size)})`}
                  >
                    {a.filename}
                  </a>

                  <span className="text-xs text-gray-400 flex-shrink-0">{formatSize(a.size)}</span>

                  {/* Individual delete — always visible */}
                  {canDelete && (
                    <button
                      onClick={() => handleDeleteOne(a.id)}
                      className="text-gray-400 hover:text-red-500 transition-colors flex-shrink-0"
                      title={`Remove ${a.filename}`}
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
