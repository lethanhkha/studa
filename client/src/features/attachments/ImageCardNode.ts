import { Node, mergeAttributes } from "@tiptap/core";
import { formatFileSize, getAttachmentBlob } from "../../lib/repositories/attachment-repo";

export interface AttachmentPreviewHandler {
  onPreview?: (attachmentId: string, kind: "image" | "pdf", originalName: string) => void;
}

export const ImageCardNode = Node.create<AttachmentPreviewHandler>({
  name: "imageCard",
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
      originalName: { default: "Ảnh chụp bảng" },
      sizeBytes: { default: 0 },
      alt: { default: "" },
    };
  },

  parseHTML() {
    return [{ tag: "figure[data-image-card]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "figure",
      mergeAttributes(HTMLAttributes, {
        "data-image-card": "",
        class: "studa-image-card",
      }),
    ];
  },

  addNodeView() {
    const onPreview = this.options.onPreview;
    return ({ node }) => {
      const dom = document.createElement("figure");
      dom.className = "studa-image-card";
      dom.setAttribute("data-image-card", "");
      dom.style.cssText =
        "margin: 12px 0; border: 1px solid var(--border-subtle); border-radius: 8px; overflow: hidden; background: var(--bg-elevated); cursor: pointer; max-width: 100%;";

      const img = document.createElement("img");
      img.style.cssText =
        "display: block; max-width: 100%; max-height: 420px; width: 100%; object-fit: contain; background: var(--bg-surface);";

      const placeholder = document.createElement("div");
      placeholder.style.cssText =
        "padding: 20px; text-align: center; font-size: 13px; color: var(--text-muted);";
      placeholder.textContent = "Đang tải ảnh từ bộ nhớ cục bộ...";

      const caption = document.createElement("figcaption");
      caption.style.cssText =
        "display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 8px 12px; font-size: 12px; color: var(--text-secondary); border-top: 1px solid var(--border-subtle);";

      const nameSpan = document.createElement("span");
      nameSpan.style.cssText = "overflow: hidden; text-overflow: ellipsis; white-space: nowrap;";
      const sizeSpan = document.createElement("span");
      sizeSpan.className = "font-mono-num";
      sizeSpan.style.cssText = "flex-shrink: 0; color: var(--text-muted);";

      caption.append(nameSpan, sizeSpan);
      dom.append(placeholder, caption);

      let currentUrl: string | null = null;
      let destroyed = false;

      const updateMeta = (attachmentId: string, originalName: string, sizeBytes: number, alt: string) => {
        nameSpan.textContent = originalName || "Ảnh chụp bảng";
        sizeSpan.textContent = sizeBytes > 0 ? formatFileSize(sizeBytes) : "";
        img.alt = alt || originalName || "Ảnh chụp bảng";
        dom.onclick = () => {
          if (attachmentId) {
            onPreview?.(attachmentId, "image", originalName || "Ảnh chụp bảng");
          }
        };
      };

      const loadBlob = async (attachmentId: string) => {
        if (!attachmentId) {
          placeholder.textContent = "Thiếu mã ảnh đính kèm.";
          return;
        }
        const entry = await getAttachmentBlob(attachmentId);
        if (destroyed) return;
        if (!entry) {
          placeholder.textContent = "Ảnh chưa có trong bộ nhớ offline. Hãy kết nối mạng để tải.";
          return;
        }
        if (currentUrl) URL.revokeObjectURL(currentUrl);
        currentUrl = URL.createObjectURL(entry.blob);
        img.src = currentUrl;
        if (placeholder.parentElement === dom) {
          dom.insertBefore(img, caption);
          placeholder.remove();
        }
      };

      const initialId = String(node.attrs.attachmentId ?? "");
      updateMeta(
        initialId,
        String(node.attrs.originalName ?? ""),
        Number(node.attrs.sizeBytes ?? 0),
        String(node.attrs.alt ?? ""),
      );
      void loadBlob(initialId);

      return {
        dom,
        update: (updatedNode) => {
          if (updatedNode.type.name !== "imageCard") return false;
          const nextId = String(updatedNode.attrs.attachmentId ?? "");
          updateMeta(
            nextId,
            String(updatedNode.attrs.originalName ?? ""),
            Number(updatedNode.attrs.sizeBytes ?? 0),
            String(updatedNode.attrs.alt ?? ""),
          );
          if (nextId !== initialId) {
            void loadBlob(nextId);
          }
          return true;
        },
        destroy: () => {
          destroyed = true;
          if (currentUrl) {
            URL.revokeObjectURL(currentUrl);
            currentUrl = null;
          }
        },
      };
    };
  },
});
