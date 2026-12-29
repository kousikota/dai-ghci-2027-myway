import { PATHWAYS, type Language, type Pack, type PathwayKey } from "../../api/lessons";

/** Pathway names for teachers. Children never see these: their handouts carry only a shape. */
export const PATHWAY_NAMES: Record<PathwayKey, string> = {
  curiosity: "Curiosity Booster",
  scaffolded: "Scaffolded Learning",
  accessible: "Accessible Learning",
};

/** Short codes for the versions, used in file names the teacher saves (never on the sheet). */
export const PATHWAY_CODES: Record<PathwayKey, string> = {
  curiosity: "CB",
  scaffolded: "SL",
  accessible: "AL",
};

/** The printable sheets: the three handouts, the exit tickets and the teacher key. */
export type SheetKey = PathwayKey | "exit" | "key";
export const SHEETS: SheetKey[] = [...PATHWAYS, "exit", "key"];

export const PATHWAY_FOR: Record<PathwayKey, string> = {
  curiosity: "For children ready to go further: richer ideas and a challenge.",
  scaffolded: "For children who learn best in small steps: a worked example and hints.",
  accessible:
    "For children who find reading hard: short sentences and a short hint, with the audio.",
};

export interface HandoutLabels {
  big_idea: string;
  words: string;
  example: string;
  picture: string;
  try_it: string;
  think: string;
  hint: string;
  grade: string;
  feel: string;
}

// The handout's section headings, in the pack's language. The same words as the printed
// handouts (.claude/skills/myway/scripts/build_worksheets.py).
const LABELS: Record<Language, HandoutLabels> = {
  en: {
    big_idea: "Big idea",
    words: "Key words",
    example: "Let's see how",
    picture: "Look",
    try_it: "Your turn",
    think: "Think about it",
    hint: "Hint",
    grade: "Class",
    feel: "How did this feel?",
  },
  ta: {
    big_idea: "முக்கியக் கருத்து",
    words: "முக்கியச் சொற்கள்",
    example: "எப்படி என்று பார்ப்போம்",
    picture: "பார்",
    try_it: "இப்போது நீ செய்",
    think: "யோசித்துப் பார்",
    hint: "குறிப்பு",
    grade: "வகுப்பு",
    feel: "இது எப்படி இருந்தது?",
  },
  hi: {
    big_idea: "मुख्य बात",
    words: "ज़रूरी शब्द",
    example: "आइए देखें",
    picture: "देखो",
    try_it: "अब तुम्हारी बारी",
    think: "सोचो ज़रा",
    hint: "संकेत",
    grade: "कक्षा",
    feel: "यह कैसा लगा?",
  },
};

/** The handout's headings in a language, for a student's topic (which has no label overrides). */
export function labelsFor(language: Language): HandoutLabels {
  return LABELS[language];
}

export function handoutLabels(pack: Pack): HandoutLabels {
  return { ...LABELS[pack.meta.language], ...(pack.labels ?? {}) };
}

/**
 * The pack's drawing as an image address. Shown through <img>, never inserted into the page,
 * so nothing in an edited drawing can run as script.
 */
export function pictureSrc(svg: string): string {
  const withNamespace = svg.includes("xmlns")
    ? svg
    : svg.replace("<svg", "<svg xmlns='http://www.w3.org/2000/svg'");
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNamespace)}`;
}

/** An audio script's lines, each split at its [pause] marks. */
export function scriptLines(
  script: string,
): { text: string; pause: "" | "pause" | "long pause" }[][] {
  return script
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts: { text: string; pause: "" | "pause" | "long pause" }[] = [];
      const pattern = /\[(long pause|pause)\]/gi;
      let start = 0;
      for (const match of line.matchAll(pattern)) {
        parts.push({
          text: line.slice(start, match.index).trim(),
          pause: (match[1] ?? "pause").toLowerCase() as "pause" | "long pause",
        });
        start = match.index + match[0].length;
      }
      const rest = line.slice(start).trim();
      if (rest) parts.push({ text: rest, pause: "" });
      return parts;
    });
}
