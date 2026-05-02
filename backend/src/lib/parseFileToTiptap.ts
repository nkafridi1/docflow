interface TiptapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TiptapNode[];
  text?: string;
}

export function parseTextToTiptapNodes(rawContent: string): TiptapNode[] {
  const paragraphs = rawContent.split(/\n{2,}/).filter(Boolean);

  return paragraphs.map((para): TiptapNode => {
    const trimmed = para.trim();

    const h1 = trimmed.match(/^# (.+)/s);
    const h2 = trimmed.match(/^## (.+)/s);
    const h3 = trimmed.match(/^### (.+)/s);

    if (h3) return { type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: h3[1] }] };
    if (h2) return { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: h2[1] }] };
    if (h1) return { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: h1[1] }] };

    const lines = trimmed.split("\n");
    const isBulletList = lines.every((l) => /^[-*] /.test(l));
    if (isBulletList) {
      return {
        type: "bulletList",
        content: lines.map((l) => ({
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: l.replace(/^[-*] /, "") }] }],
        })),
      };
    }

    const isOrderedList = lines.every((l) => /^\d+\. /.test(l));
    if (isOrderedList) {
      return {
        type: "orderedList",
        content: lines.map((l) => ({
          type: "listItem",
          content: [{ type: "paragraph", content: [{ type: "text", text: l.replace(/^\d+\. /, "") }] }],
        })),
      };
    }

    const inlineContent: TiptapNode[] = [];
    lines.forEach((line, i) => {
      inlineContent.push({ type: "text", text: line });
      if (i < lines.length - 1) inlineContent.push({ type: "hardBreak" });
    });
    return { type: "paragraph", content: inlineContent };
  });
}
