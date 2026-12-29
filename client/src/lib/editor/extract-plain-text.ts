const BLOCK_NODE_TYPES = new Set([
  "paragraph",
  "heading",
  "listItem",
  "taskItem",
  "codeBlock",
  "mathBlock",
  "imageCard",
  "pdfChip",
]);

interface TipTapNodeLike {
  type?: unknown;
  text?: unknown;
  attrs?: Record<string, unknown>;
  content?: unknown;
}

function isNodeLike(value: unknown): value is TipTapNodeLike {
  return typeof value === "object" && value !== null;
}

function walk(node: unknown): string {
  if (typeof node === "string") {
    return node;
  }
  if (Array.isArray(node)) {
    return node.map(walk).join("");
  }
  if (!isNodeLike(node)) {
    return "";
  }

  const type = typeof node.type === "string" ? node.type : "";
  let out = "";

  if (type === "text" && typeof node.text === "string") {
    out += node.text;
  }

  const attrs = node.attrs;
  if (attrs && typeof attrs === "object") {
    if (typeof attrs.latex === "string") {
      out += attrs.latex;
    }
    if (typeof attrs.alt === "string") {
      out += attrs.alt;
    }
    if ((type === "imageCard" || type === "pdfChip") && typeof attrs.originalName === "string") {
      out += out ? ` ${attrs.originalName}` : attrs.originalName;
    }
  }

  if (Array.isArray(node.content)) {
    out += node.content.map(walk).join("");
  } else if (node.content !== undefined) {
    out += walk(node.content);
  }

  if (BLOCK_NODE_TYPES.has(type)) {
    return `${out}\n`;
  }
  return out;
}

function normalizeWhitespace(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractPlainText(doc: unknown): string {
  return normalizeWhitespace(walk(doc));
}
