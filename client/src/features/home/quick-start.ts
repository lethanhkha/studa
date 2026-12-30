import type { SubjectColorToken } from "@studa/shared";
import {
  createChapter,
  createSemester,
  createSubject,
} from "../../lib/repositories/hierarchy-repo";
import { createNote } from "../../lib/repositories/note-repo";

export type QuickStartTemplateId = "basic" | "it-semester" | "self-study";

export interface QuickStartResult {
  semesterId: string;
  firstSubjectId: string;
  firstChapterId: string;
  firstNoteId: string;
}

interface TemplateSubjectSeed {
  name: string;
  code: string;
  colorToken: SubjectColorToken;
  chapterTitle: string;
  noteTitle?: string;
  noteText?: string;
}

const TEMPLATES: Record<
  QuickStartTemplateId,
  { semesterName: string; subjects: TemplateSubjectSeed[] }
> = {
  basic: {
    semesterName: "HK2 2026-2027",
    subjects: [
      {
        name: "Môn học đầu tiên",
        code: "GEN101",
        colorToken: "cobalt",
        chapterTitle: "Tuần 1 — Khởi động",
        noteTitle: "Chào mừng đến với Studa",
        noteText: "Dùng # cho tiêu đề, - [ ] cho checklist, ``` cho code block và $$...$$ cho công thức LaTeX.",
      },
    ],
  },
  "it-semester": {
    semesterName: "HK2 2026-2027",
    subjects: [
      {
        name: "CTDL & Giải thuật",
        code: "CS201",
        colorToken: "cobalt",
        chapterTitle: "Chương 1 — Độ phức tạp thuật toán",
        noteTitle: "Ghi chú buổi 1 — Big-O",
        noteText: "Đánh giá thời gian chạy O(n log n) cho QuickSort / MergeSort. Checklist: ôn đệ quy và cây nhị phân.",
      },
      {
        name: "Cơ sở dữ liệu",
        code: "CS204",
        colorToken: "emerald",
        chapterTitle: "Chương 1 — Mô hình quan hệ & SQL",
      },
      {
        name: "Mạng máy tính",
        code: "CS207",
        colorToken: "terracotta",
        chapterTitle: "Chương 1 — Tổng quan OSI & TCP/IP",
      },
    ],
  },
  "self-study": {
    semesterName: "Tự học 2026",
    subjects: [
      {
        name: "TOEIC Listening & Reading",
        code: "ENG",
        colorToken: "amber",
        chapterTitle: "Từ vựng Part 5–6",
        noteTitle: "Mẹo ngữ pháp tuần 1",
        noteText: "Ghi lại cụm từ hay gặp, bẫy thì và câu hỏi sai để ôn trước ngày thi.",
      },
      {
        name: "Dự án cá nhân",
        code: "DEV",
        colorToken: "plum",
        chapterTitle: "Ý tưởng & Ghi chép kỹ thuật",
      },
    ],
  },
};

export async function applyQuickStartTemplate(
  templateId: QuickStartTemplateId,
): Promise<QuickStartResult> {
  const spec = TEMPLATES[templateId];
  const semester = await createSemester({
    name: spec.semesterName,
    isCurrent: true,
  });

  let firstSubjectId = "";
  let firstChapterId = "";
  let firstNoteId = "";

  for (let i = 0; i < spec.subjects.length; i += 1) {
    const subSpec = spec.subjects[i]!;
    const subject = await createSubject({
      semesterId: semester.id,
      name: subSpec.name,
      code: subSpec.code,
      colorToken: subSpec.colorToken,
    });
    const chapter = await createChapter({
      subjectId: subject.id,
      title: subSpec.chapterTitle,
    });

    if (i === 0) {
      firstSubjectId = subject.id;
      firstChapterId = chapter.id;
      const text =
        subSpec.noteText ??
        "Ghi chú đầu tiên của bạn trên Studa — lưu offline tức thì và tự đồng bộ khi có mạng.";
      const note = await createNote({
        subjectId: subject.id,
        chapterId: chapter.id,
        title: subSpec.noteTitle ?? `Ghi chú mở đầu — ${subSpec.name}`,
        contentJson: {
          type: "doc",
          content: [
            {
              type: "paragraph",
              content: [{ type: "text", text }],
            },
          ],
        },
        contentText: text,
      });
      firstNoteId = note.id;
    }
  }

  return {
    semesterId: semester.id,
    firstSubjectId,
    firstChapterId,
    firstNoteId,
  };
}
