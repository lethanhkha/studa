import { Node, mergeAttributes } from "@tiptap/core";
import { formatFileSize } from "../../lib/repositories/attachment-repo";
import type { AttachmentPreviewHandler } from "./ImageCardNode";

export const PdfChipNode = Node.create<AttachmentPreviewHandler>({
  name: "pdfChip",
  group: "block",
  atom: true,
  selectable: true,

  addOptions() {
    return {
      onPreview: undefined,
    };
  },

  addAttributes() {
    return {
      attachmentId: { default: "" },
      originalName: { default: "tai-lieu.pdf" },
      sizeBytes: { default: 0 },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-pdf-chip]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-pdf-chip": "",
        class: "studa-pdf-chip",
      }),
    ];
  },

  addNodeView() {
    const onPreview = this.options.onPreview;
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className = "studa-pdf-chip";
      dom.setAttribute("data-pdf-chip", "");
      dom.setAttribute("role", "button");
      dom.setAttribute("tabindex", "0");
      dom.style.cssText =
        "margin: 10px 0; padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 12px; border: 1px solid var(--border-subtle); border-radius: 8px; background: var(--bg-elevated); cursor: pointer; max-width: 100%;";

      const left = document.createElement("div");
      left.style.cssText = "display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1;";

      const badge = document.createElement("span");
      badge.textContent = "PDF";
      badge.className = "font-mono-num";
      badge.style.cssText =
        "padding: 2px 6px; font-size: 11px; font-weight: 600; border-radius: 4px; background: var(--accent-soft); color: var(--accent-primary); flex-shrink: 0;";

      const meta = document.createElement("div");
      meta.style.cssText = "min-width: 0; display: flex; flex-direction: column; gap: 2px;";

      const title = document.createElement("span");
      title.style.cssText =
        "font-size: 13px; font-weight: 500; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;";

      const size = document.createElement("span");
      size.className = "font-mono-num";
      size.style.cssText = "font-size: 11px; color: var(--text-muted);";

      meta.append(title, size);
      left.append(badge, meta);

      const action = document.createElement("span");
      action.textContent = "Xem PDF";
      action.style.cssText =
        "font-size: 12px; font-weight: 500; color: var(--accent-primary); flex-shrink: 0;";

      dom.append(left, action);

      const applyAttrs = (attachmentId: string, originalName: string, sizeBytes: number) => {
        title.textContent = originalName || "tai-lieu.pdf";
        size.textContent = sizeBytes > 0 ? formatFileSize(sizeBytes) : "Tài liệu PDF";
        const trigger = () => {
          if (attachmentId) {
            onPreview?.(attachmentId, "pdf", originalName || "tai-lieu.pdf");
          }
        };
        dom.onclick = trigger;
        dom.onkeydown = (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            trigger();
          }
        };
      };

      applyAttrs(
        String(node.attrs.attachmentId ?? ""),
        String(node.attrs.originalName ?? ""),
        Number(node.attrs.sizeBytes ?? 0),
      );

      return {
        dom,
        update: (updatedNode) => {
          if (updatedNode.type.name !== "pdfChip") return false;
          applyAttrs(
            String(updatedNode.attrs.attachmentId ?? ""),
            String(updatedNode.attrs.originalName ?? ""),
            Number(updatedNode.attrs.sizeBytes ?? 0),
          );
          return true;
        },
      };
    };
  },
});
