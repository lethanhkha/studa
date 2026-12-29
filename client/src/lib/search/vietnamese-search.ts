import type { SubjectColorToken } from "@studa/shared";
import { studaDb } from "../db/studa-db";

export interface SearchFilters {
  pinnedOnly?: boolean;
  hasPdf?: boolean;
  hasImage?: boolean;
  subjectId?: string | null;
}

export interface SearchResultItem {
  noteId: string;
  semesterId: string;
  semesterIsArchived: boolean;
  subjectId: string;
  chapterId: string | null;
  subjectName: string;
  subjectColor: SubjectColorToken;
  title: string;
  snippet: string;
  tags: string[];
  isPinned: boolean;
  hasImage: boolean;
  hasPdf: boolean;
  updatedAt: string;
  score: number;
}

export interface HighlightSegment {
  text: string;
  matched: boolean;
}

export function normalizeVietnamese(input: string): string {
  return input
    .replaceAll("đ", "d")
    .replaceAll("Đ", "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeCharKeepLength(ch: string): string {
  if (ch === "đ" || ch === "Đ") return "d";
  return ch
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function buildNormalizedWithMap(text: string): { normalized: string; indexMap: number[] } {
  let normalized = "";
  const indexMap: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const mapped = normalizeCharKeepLength(text[i]!);
    for (let j = 0; j < mapped.length; j += 1) {
      normalized += mapped[j];
      indexMap.push(i);
    }
  }
  return { normalized, indexMap };
}

export function highlightMatches(text: string, query: string): HighlightSegment[] {
  const normalizedQuery = normalizeVietnamese(query);
  if (!text || !normalizedQuery) {
    return [{ text, matched: false }];
  }

  const tokens = Array.from(new Set(normalizedQuery.split(" ").filter(Boolean)));
  if (tokens.length === 0) {
    return [{ text, matched: false }];
  }

  const { normalized, indexMap } = buildNormalizedWithMap(text);
  const covered = new Array<boolean>(text.length).fill(false);

  const candidates = [normalizedQuery, ...tokens];
  for (const needle of candidates) {
    if (!needle) continue;
    let fromIdx = 0;
    while (fromIdx < normalized.length) {
      const hit = normalized.indexOf(needle, fromIdx);
      if (hit === -1) break;
      const startOrig = indexMap[hit] ?? 0;
      const endOrig = (indexMap[hit + needle.length - 1] ?? text.length - 1) + 1;
      for (let k = startOrig; k < endOrig && k < text.length; k += 1) {
        covered[k] = true;
      }
      fromIdx = hit + 1;
    }
  }

  const segments: HighlightSegment[] = [];
  let segStart = 0;
  let segMatched = covered[0] ?? false;

  for (let i = 1; i < text.length; i += 1) {
    const cur = covered[i] ?? false;
    if (cur !== segMatched) {
      segments.push({ text: text.slice(segStart, i), matched: segMatched });
      segStart = i;
      segMatched = cur;
    }
  }
  segments.push({ text: text.slice(segStart), matched: segMatched });
  return segments;
}

function buildSnippet(contentText: string, query: string, maxLen = 140): string {
  const flat = contentText.replace(/\s+/g, " ").trim();
  if (!flat) return "";
  if (flat.length <= maxLen) return flat;

  const normalizedQuery = normalizeVietnamese(query);
  if (!normalizedQuery) {
    return `${flat.slice(0, maxLen).trim()}...`;
  }

  const { normalized, indexMap } = buildNormalizedWithMap(flat);
  const tokens = normalizedQuery.split(" ").filter(Boolean);
  let hitPos = normalized.indexOf(normalizedQuery);
  if (hitPos === -1 && tokens[0]) {
    hitPos = normalized.indexOf(tokens[0]);
  }

  if (hitPos === -1) {
    return `${flat.slice(0, maxLen).trim()}...`;
  }

  const origHit = indexMap[hitPos] ?? 0;
  const start = Math.max(0, origHit - 40);
  const end = Math.min(flat.length, start + maxLen);
  const prefix = start > 0 ? "..." : "";
  const suffix = end < flat.length ? "..." : "";
  return `${prefix}${flat.slice(start, end).trim()}${suffix}`;
}

export async function searchNotesOffline(
  query: string,
  filters: SearchFilters = {},
): Promise<SearchResultItem[]> {
  const [notes, subjects, semesters, tags, noteTags, attachments] = await Promise.all([
    studaDb.notes.toArray(),
    studaDb.subjects.toArray(),
    studaDb.semesters.toArray(),
    studaDb.tags.toArray(),
    studaDb.noteTags.toArray(),
    studaDb.attachments.toArray(),
  ]);

  const semesterMap = new Map(
    semesters.filter((s) => !s.deletedAt).map((s) => [s.id, s]),
  );
  const subjectMap = new Map(
    subjects.filter((s) => !s.deletedAt).map((s) => [s.id, s]),
  );
  const tagMap = new Map(
    tags.filter((t) => !t.deletedAt).map((t) => [t.id, t]),
  );

  const noteTagsMap = new Map<string, string[]>();
  for (const nt of noteTags) {
    if (nt.deletedAt) continue;
    const tag = tagMap.get(nt.tagId);
    if (!tag) continue;
    const list = noteTagsMap.get(nt.noteId) ?? [];
    list.push(tag.name);
    noteTagsMap.set(nt.noteId, list);
  }

  const noteMediaMap = new Map<string, { hasImage: boolean; hasPdf: boolean }>();
  for (const att of attachments) {
    if (att.deletedAt) continue;
    const flags = noteMediaMap.get(att.noteId) ?? { hasImage: false, hasPdf: false };
    if (att.kind === "image") flags.hasImage = true;
    if (att.kind === "pdf") flags.hasPdf = true;
    noteMediaMap.set(att.noteId, flags);
  }

  const normalizedQuery = normalizeVietnamese(query);
  const tokens = normalizedQuery ? normalizedQuery.split(" ").filter(Boolean) : [];

  const results: SearchResultItem[] = [];

  for (const note of notes) {
    if (note.deletedAt) continue;
    if (filters.pinnedOnly && !note.isPinned) continue;
    if (filters.subjectId && note.subjectId !== filters.subjectId) continue;

    const subject = subjectMap.get(note.subjectId);
    if (!subject) continue;
    const semester = semesterMap.get(subject.semesterId);
    if (!semester) continue;

    const media = noteMediaMap.get(note.id) ?? { hasImage: false, hasPdf: false };
    if (filters.hasPdf && !media.hasPdf) continue;
    if (filters.hasImage && !media.hasImage) continue;

    const tagNames = noteTagsMap.get(note.id) ?? [];

    let score = note.isPinned ? 5 : 0;
    if (tokens.length > 0) {
      const normTitle = normalizeVietnamese(note.title);
      const normContent = normalizeVietnamese(note.contentText);
      const normSubject = normalizeVietnamese(subject.name);
      const normTags = normalizeVietnamese(tagNames.join(" "));
      const combined = `${normTitle} ${normTags} ${normSubject} ${normContent}`;

      const allMatch = tokens.every((token) => combined.includes(token));
      if (!allMatch) continue;

      if (normTitle.includes(normalizedQuery)) {
        score += 50;
      }
      for (const token of tokens) {
        if (normTitle.includes(token)) score += 20;
        if (normTags.includes(token)) score += 15;
        if (normSubject.includes(token)) score += 12;
        if (normContent.includes(token)) score += 10;
      }
    }

    results.push({
      noteId: note.id,
      semesterId: semester.id,
      semesterIsArchived: semester.isArchived,
      subjectId: subject.id,
      chapterId: note.chapterId,
      subjectName: subject.name,
      subjectColor: subject.colorToken,
      title: note.title || "Ghi chú chưa đặt tên",
      snippet: buildSnippet(note.contentText, query, 140),
      tags: tagNames,
      isPinned: note.isPinned,
      hasImage: media.hasImage,
      hasPdf: media.hasPdf,
      updatedAt: note.updatedAt,
      score,
    });
  }

  results.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return results.slice(0, 50);
}
