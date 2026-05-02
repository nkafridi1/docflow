import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Placeholder from "@tiptap/extension-placeholder";
import { getDocument, updateDocument, importIntoDocument, type Document } from "../api/documents";
import EditorToolbar from "../components/EditorToolbar";
import ShareModal from "../components/ShareModal";
import AttachmentsPanel from "../components/AttachmentsPanel";
import { useAuth } from "../context/AuthContext";

type SaveStatus = "saved" | "saving" | "unsaved" | "error";

export default function EditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [doc, setDoc] = useState<Document | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("saved");
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState("");
  const [showShare, setShowShare] = useState(false);
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const canEdit = doc?.isOwner || doc?.permission === "edit";

  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({ placeholder: "Start typing your document…" }),
    ],
    editable: false,
    onUpdate: ({ editor }) => {
      if (!canEdit) return;
      setSaveStatus("unsaved");
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        saveContent(editor.getJSON());
      }, 1000);
    },
  });

  useEffect(() => {
    if (!id) return;
    loadDocument(id);
  }, [id]);

  async function loadDocument(docId: string) {
    setLoading(true);
    try {
      const data = await getDocument(docId);
      setDoc(data as Document);
      setTitleInput(data.title);
    } catch {
      navigate("/");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!editor || !doc) return;
    editor.setEditable(canEdit ?? false);
    if (doc.content) {
      try {
        editor.commands.setContent(JSON.parse(doc.content));
      } catch {
        editor.commands.setContent(doc.content);
      }
    }
  }, [editor, doc?.id]);

  useEffect(() => {
    if (editor) editor.setEditable(canEdit ?? false);
  }, [canEdit, editor]);

  const saveContent = useCallback(
    async (content: object) => {
      if (!id || !canEdit) return;
      setSaveStatus("saving");
      try {
        await updateDocument(id, { content: JSON.stringify(content) });
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    },
    [id, canEdit]
  );

  async function saveTitle() {
    if (!id || !doc || titleInput === doc.title) {
      setEditingTitle(false);
      return;
    }
    try {
      const updated = await updateDocument(id, { title: titleInput });
      setDoc((prev) => (prev ? { ...prev, title: updated.title } : prev));
    } finally {
      setEditingTitle(false);
    }
  }

  async function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !id) return;
    setImportError("");
    setImporting(true);
    try {
      const updated = await importIntoDocument(id, file);
      // Reload editor content with merged result
      if (editor && updated.content) {
        try {
          editor.commands.setContent(JSON.parse(updated.content));
        } catch {
          editor.commands.setContent(updated.content);
        }
      }
      setSaveStatus("saved");
    } catch (err: any) {
      setImportError(err.response?.data?.error ?? "Import failed");
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

  const statusLabel: Record<SaveStatus, string> = {
    saved: "All changes saved",
    saving: "Saving…",
    unsaved: "Unsaved changes",
    error: "Save failed",
  };

  const statusColor: Record<SaveStatus, string> = {
    saved: "text-green-600",
    saving: "text-gray-400",
    unsaved: "text-amber-500",
    error: "text-red-500",
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-400">Loading…</div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Header */}
      <header className="border-b border-gray-200 px-4 py-2 flex items-center gap-4">
        <button
          onClick={() => navigate("/")}
          className="text-gray-400 hover:text-gray-600 p-1"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </button>

        <div className="flex items-center gap-2 flex-1 min-w-0">
          <div className="w-7 h-7 bg-blue-600 rounded flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          {editingTitle && canEdit ? (
            <input
              autoFocus
              value={titleInput}
              onChange={(e) => setTitleInput(e.target.value)}
              onBlur={saveTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveTitle();
                if (e.key === "Escape") {
                  setTitleInput(doc?.title ?? "");
                  setEditingTitle(false);
                }
              }}
              className="text-base font-medium border-b border-blue-500 focus:outline-none bg-transparent min-w-0 flex-1"
            />
          ) : (
            <span
              className={`text-base font-medium text-gray-900 truncate ${canEdit ? "cursor-pointer hover:text-blue-600" : ""}`}
              onClick={() => canEdit && setEditingTitle(true)}
              title={canEdit ? "Click to rename" : undefined}
            >
              {doc?.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 flex-shrink-0">
          <span className={`text-xs ${statusColor[saveStatus]}`}>
            {statusLabel[saveStatus]}
          </span>

          {canEdit && (
            <>
              {importError && (
                <span className="text-xs text-red-500">{importError}</span>
              )}
              <button
                onClick={() => importRef.current?.click()}
                disabled={importing}
                className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                title="Import .txt or .md file content into this document"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
                {importing ? "Importing…" : "Import"}
              </button>
              <input
                ref={importRef}
                type="file"
                accept=".txt,.md"
                className="hidden"
                onChange={handleImport}
              />
            </>
          )}

          {!doc?.isOwner && doc?.permission && (
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded">
              {doc.permission === "edit" ? "Can edit" : "View only"}
            </span>
          )}

          {doc?.isOwner && (
            <button
              onClick={() => setShowShare(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              Share
            </button>
          )}

          <div className="w-7 h-7 bg-gray-200 rounded-full flex items-center justify-center text-xs font-medium text-gray-600">
            {user?.name[0].toUpperCase()}
          </div>
        </div>
      </header>

      {/* Toolbar */}
      {canEdit && <EditorToolbar editor={editor} />}

      {/* Editor */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-3xl mx-auto px-16 py-12">
          <EditorContent editor={editor} />
        </div>
      </div>

      {/* Attachments panel — always visible at bottom */}
      {doc && (
        <AttachmentsPanel documentId={doc.id} canEdit={canEdit ?? false} />
      )}

      {/* Share modal */}
      {showShare && doc && (
        <ShareModal documentId={doc.id} onClose={() => setShowShare(false)} />
      )}
    </div>
  );
}
