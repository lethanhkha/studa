import type { Semester } from "@studa/shared";

export interface AcademicYearSemesterItem {
  semester: Semester;
  isSummer: boolean;
  slot: number;
}

export interface AcademicYearGroup {
  key: string;
  label: string;
  yearNumber: number | null;
  semesters: AcademicYearSemesterItem[];
  hasSummerSemester: boolean;
  suggestedSummerName: string;
  insertAfterSemesterId: string | null;
}

export function sortSemestersChronologically(semesters: Semester[]): Semester[] {
  return [...semesters].sort((a, b) => {
    const byCreated = a.createdAt.localeCompare(b.createdAt);
    if (byCreated !== 0) return byCreated;
    return a.name.localeCompare(b.name, "vi");
  });
}

function classifySemester(name: string): {
  groupKey: string;
  label: string;
  yearNumber: number | null;
  slot: number;
  isSummer: boolean;
} {
  const trimmed = name.trim();

  // Pattern 1: Summer semester with explicit academic year number
  // e.g. "HK3 (Hè) — Năm 4", "Học kỳ hè Năm 2", "Năm 3 - HK3"
  const summerYearMatch =
    /(?:hk\s*3|học\s*kỳ\s*3|kỳ\s*hè|học\s*kỳ\s*hè).*?năm\s*(\d+)/i.exec(trimmed) ??
    /năm\s*(\d+).*?(?:hk\s*3|học\s*kỳ\s*3|kỳ\s*hè|hè)/i.exec(trimmed);
  if (summerYearMatch) {
    const year = Number(summerYearMatch[1]);
    return {
      groupKey: `year-${year}`,
      label: `Năm ${year}`,
      yearNumber: year,
      slot: 3,
      isSummer: true,
    };
  }

  // Pattern 2: Standard numbered semester e.g. "Học kỳ 1", "Học kỳ 8", "Học kỳ 9"
  const numberedMatch = /^học\s*kỳ\s*(\d+)\b/i.exec(trimmed);
  if (numberedMatch) {
    const n = Number(numberedMatch[1]);
    const year = Math.max(1, Math.ceil(n / 2));
    return {
      groupKey: `year-${year}`,
      label: `Năm ${year}`,
      yearNumber: year,
      slot: n % 2 === 1 ? 1 : 2,
      isSummer: false,
    };
  }

  // Pattern 3: Year-range semester e.g. "HK1 2026-2027", "HK3 (Hè) 2026-2027"
  const rangeMatch = /hk\s*(\d)\s*(?:\([^)]*\))?\s*(\d{4}\s*-\s*\d{4})/i.exec(trimmed);
  if (rangeMatch && rangeMatch[1] && rangeMatch[2]) {
    const hk = Number(rangeMatch[1]);
    const range = rangeMatch[2].replace(/\s+/g, "");
    return {
      groupKey: `ay-${range}`,
      label: `Năm học ${range}`,
      yearNumber: null,
      slot: hk,
      isSummer: hk === 3,
    };
  }

  // Fallback: ungrouped / custom semester name
  return {
    groupKey: "other",
    label: "Học kỳ khác",
    yearNumber: null,
    slot: 99,
    isSummer: /hè|hk\s*3/i.test(trimmed),
  };
}

export function groupSemestersByAcademicYear(semesters: Semester[]): AcademicYearGroup[] {
  const ordered = sortSemestersChronologically(semesters);
  const map = new Map<
    string,
    {
      label: string;
      yearNumber: number | null;
      semesters: AcademicYearSemesterItem[];
    }
  >();

  for (const semester of ordered) {
    const meta = classifySemester(semester.name);
    const existing = map.get(meta.groupKey);
    const item: AcademicYearSemesterItem = {
      semester,
      isSummer: meta.isSummer,
      slot: meta.slot,
    };
    if (existing) {
      existing.semesters.push(item);
    } else {
      map.set(meta.groupKey, {
        label: meta.label,
        yearNumber: meta.yearNumber,
        semesters: [item],
      });
    }
  }

  const keys = Array.from(map.keys()).sort((a, b) => {
    const aIsYear = a.startsWith("year-");
    const bIsYear = b.startsWith("year-");
    if (aIsYear && bIsYear) {
      return Number(a.slice(5)) - Number(b.slice(5));
    }
    if (aIsYear) return -1;
    if (bIsYear) return 1;
    if (a === "other") return 1;
    if (b === "other") return -1;
    return a.localeCompare(b, "vi");
  });

  return keys.map((key) => {
    const entry = map.get(key)!;
    const sortedItems = [...entry.semesters].sort((a, b) => {
      if (a.slot !== b.slot) return a.slot - b.slot;
      return a.semester.createdAt.localeCompare(b.semester.createdAt);
    });
    const hasSummerSemester = sortedItems.some((item) => item.isSummer);
    const nonSummerItems = sortedItems.filter((item) => !item.isSummer);
    const anchorItem =
      nonSummerItems.length > 0
        ? nonSummerItems[nonSummerItems.length - 1]
        : sortedItems[sortedItems.length - 1];

    return {
      key,
      label: entry.label,
      yearNumber: entry.yearNumber,
      semesters: sortedItems,
      hasSummerSemester,
      suggestedSummerName:
        entry.yearNumber !== null ? `HK3 (Hè) — Năm ${entry.yearNumber}` : "HK3 (Hè)",
      insertAfterSemesterId: anchorItem?.semester.id ?? null,
    };
  });
}
