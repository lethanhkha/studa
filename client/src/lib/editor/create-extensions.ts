import type { Extensions } from "@tiptap/core";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import StarterKit from "@tiptap/starter-kit";
import { common, createLowlight } from "lowlight";
import { MathBlock, MathInline, type MathOptions } from "./math-extension";

const lowlight = createLowlight(common);

export interface CreateStudyEditorExtensionsOptions {
  placeholder?: string;
  onEditMath?: MathOptions["onEditMath"];
  extraExtensions?: Extensions;
}

export function createStudyEditorExtensions(
  options: CreateStudyEditorExtensionsOptions = {},
): Extensions {
  const { placeholder, onEditMath, extraExtensions } = options;

  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      codeBlock: false,
      link: false,
    }),
    CodeBlockLowlight.configure({
      lowlight,
      defaultLanguage: "typescript",
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
    }),
    Link.configure({
      openOnClick: false,
      autolink: true,
    }),
    Placeholder.configure({
      placeholder: placeholder ?? "Bắt đầu viết ghi chú...",
    }),
    MathInline.configure({ onEditMath }),
    MathBlock.configure({ onEditMath }),
    ...(extraExtensions ?? []),
  ];
}
