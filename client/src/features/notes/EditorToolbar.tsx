import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import {
  Bold,
  CodeXml,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListTodo,
  Sigma,
  SquareSigma,
} from "lucide-react";
import type { ReactNode } from "react";
import { GlassTooltip } from "../../components/ui/GlassTooltip";

export type MathMode = "inline" | "block";

export interface EditorToolbarProps {
  editor: Editor | null;
  onInsertLatex?: (mode: MathMode) => void;
  extraActions?: ReactNode;
}

interface ToolbarState {
  h1: boolean;
  h2: boolean;
  h3: boolean;
  bold: boolean;
  italic: boolean;
  bulletList: boolean;
  taskList: boolean;
  codeBlock: boolean;
}

const EMPTY_STATE: ToolbarState = {
  h1: false,
  h2: false,
  h3: false,
  bold: false,
  italic: false,
  bulletList: false,
  taskList: false,
  codeBlock: false,
};

interface ToolbarButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function ToolbarButton({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: ToolbarButtonProps) {
  return (
    <GlassTooltip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        disabled={disabled}
        onMouseDown={(event) => event.preventDefault()}
        onClick={onClick}
        className="w-7 h-7 shrink-0 flex items-center justify-center rounded-[6px] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
        style={{
          backgroundColor: active ? "var(--accent-soft)" : "transparent",
          color: active ? "var(--accent-primary)" : "var(--text-secondary)",
        }}
      >
        {children}
      </button>
    </GlassTooltip>
  );
}

function ToolbarDivider() {
  return (
    <span
      className="w-px h-4 mx-1 shrink-0"
      style={{ backgroundColor: "var(--border-subtle)" }}
      aria-hidden="true"
    />
  );
}

export function EditorToolbar({
  editor,
  onInsertLatex,
  extraActions,
}: EditorToolbarProps) {
  const active =
    useEditorState({
      editor,
      selector: ({ editor: current }) => {
        if (!current) {
          return EMPTY_STATE;
        }
        return {
          h1: current.isActive("heading", { level: 1 }),
          h2: current.isActive("heading", { level: 2 }),
          h3: current.isActive("heading", { level: 3 }),
          bold: current.isActive("bold"),
          italic: current.isActive("italic"),
          bulletList: current.isActive("bulletList"),
          taskList: current.isActive("taskList"),
          codeBlock: current.isActive("codeBlock"),
        };
      },
    }) ?? EMPTY_STATE;

  const disabled = !editor;

  return (
    <div
      className="flex items-center gap-0.5 overflow-x-auto shrink-0 py-2"
      style={{
        borderTop: "1px solid var(--border-subtle)",
        borderBottom: "1px solid var(--border-subtle)",
      }}
      role="toolbar"
      aria-label="Thanh công cụ định dạng"
    >
      <ToolbarButton
        label="Tiêu đề cấp 1"
        active={active.h1}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
      >
        <Heading1 className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>
      <ToolbarButton
        label="Tiêu đề cấp 2"
        active={active.h2}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
      >
        <Heading2 className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>
      <ToolbarButton
        label="Tiêu đề cấp 3"
        active={active.h3}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
      >
        <Heading3 className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        label="In đậm"
        active={active.bold}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleBold().run()}
      >
        <Bold className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>
      <ToolbarButton
        label="In nghiêng"
        active={active.italic}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleItalic().run()}
      >
        <Italic className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        label="Danh sách gạch đầu dòng"
        active={active.bulletList}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleBulletList().run()}
      >
        <List className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>
      <ToolbarButton
        label="Danh sách công việc"
        active={active.taskList}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleTaskList().run()}
      >
        <ListTodo className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>
      <ToolbarButton
        label="Khối mã"
        active={active.codeBlock}
        disabled={disabled}
        onClick={() => editor?.chain().focus().toggleCodeBlock().run()}
      >
        <CodeXml className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>

      <ToolbarDivider />

      <ToolbarButton
        label="Công thức LaTeX nội tuyến"
        disabled={disabled || !onInsertLatex}
        onClick={() => onInsertLatex?.("inline")}
      >
        <Sigma className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>
      <ToolbarButton
        label="Khối công thức LaTeX"
        disabled={disabled || !onInsertLatex}
        onClick={() => onInsertLatex?.("block")}
      >
        <SquareSigma className="w-4 h-4" strokeWidth={1.5} />
      </ToolbarButton>

      {extraActions ? (
        <div className="ml-auto pl-2 flex items-center gap-1 shrink-0">{extraActions}</div>
      ) : null}
    </div>
  );
}
