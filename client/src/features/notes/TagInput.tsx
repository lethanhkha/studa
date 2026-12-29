import { Tag, X } from "lucide-react";
import { useState } from "react";
import {
  assignTagToNote,
  findOrCreateTag,
  removeTagFromNote,
  slugifyTag,
} from "../../lib/repositories/note-repo";
import { useAllTags, useNoteTags } from "./useNotes";

export interface TagInputProps {
  noteId: string;
}

export function TagInput({ noteId }: TagInputProps) {
  const noteTags = useNoteTags(noteId);
  const allTags = useAllTags();
  const [input, setInput] = useState("");

  const tags = noteTags ?? [];
  const attachedIds = new Set(tags.map((tag) => tag.id));
  const normalizedInput = input.trim().toLowerCase();
  const slugQuery = slugifyTag(input);

  const suggestions = (allTags ?? [])
    .filter((tag) => !attachedIds.has(tag.id))
    .filter((tag) => {
      if (!normalizedInput) return true;
      return (
        tag.name.toLowerCase().includes(normalizedInput) ||
        (slugQuery.length > 0 && tag.slug.includes(slugQuery))
      );
    })
    .slice(0, 6);

  async function handleAddTag(rawName: string) {
    const name = rawName.trim();
    if (!name) return;
    const slug = slugifyTag(name);
    const alreadyAttached = tags.some(
      (tag) => tag.slug === slug || tag.name.toLowerCase() === name.toLowerCase(),
    );
    if (alreadyAttached) {
      setInput("");
      return;
    }
    try {
      const tag = await findOrCreateTag({ name });
      await assignTagToNote(noteId, tag.id);
      setInput("");
    } catch {
      // Keep the typed text so the user can retry.
    }
  }

  async function handleRemoveTag(tagId: string) {
    try {
      await removeTagFromNote(noteId, tagId);
    } catch {
      // Ignore transient local DB failures; the chip stays visible.
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <Tag
          className="w-3.5 h-3.5 shrink-0"
          strokeWidth={1.5}
          style={{ color: "var(--text-muted)" }}
          aria-hidden="true"
        />
        {tags.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 h-6 pl-2 pr-1 rounded-[6px] text-[12px] font-medium"
            style={{
              backgroundColor: "var(--bg-elevated)",
              border: "1px solid var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <span className="max-w-[160px] truncate">{tag.name}</span>
            <button
              type="button"
              onClick={() => void handleRemoveTag(tag.id)}
              className="p-0.5 rounded-[4px] cursor-pointer"
              style={{ color: "var(--text-muted)" }}
              aria-label={`Gỡ thẻ ${tag.name}`}
              title={`Gỡ thẻ ${tag.name}`}
            >
              <X className="w-3 h-3" strokeWidth={1.5} />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.nativeEvent.isComposing) return;
            if (event.key === "Enter") {
              event.preventDefault();
              void handleAddTag(input);
            } else if (event.key === "Backspace" && input.length === 0 && tags.length > 0) {
              const lastTag = tags[tags.length - 1];
              if (lastTag) {
                void handleRemoveTag(lastTag.id);
              }
            }
          }}
          placeholder={tags.length === 0 ? "Thêm thẻ và nhấn Enter..." : "Thêm thẻ..."}
          className="h-6 min-w-[130px] flex-1 bg-transparent border-0 outline-none text-[12px]"
          style={{ color: "var(--text-primary)" }}
          aria-label="Thêm thẻ"
        />
      </div>

      {suggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px]" style={{ color: "var(--text-muted)" }}>
            Gợi ý:
          </span>
          {suggestions.map((tag) => (
            <button
              key={tag.id}
              type="button"
              onClick={() => void handleAddTag(tag.name)}
              className="h-6 px-2 rounded-[6px] text-[11px] cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface)",
                border: "1px solid var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              {tag.name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
