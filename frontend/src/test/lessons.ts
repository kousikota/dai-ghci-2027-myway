// A lesson with a small, complete pack, for tests of the lesson page.

const SVG = "<svg viewBox='0 0 10 10'><circle cx='5' cy='5' r='4'/></svg>";

function tier(name: string, extra: { hints?: string[]; think?: string[]; audio: string }) {
  return {
    summary: [`${name} summary of equal groups.`],
    big_idea: [`${name}: equal groups have the same number in each group.`],
    words: [
      { word: "equal groups", help: `${name} help for equal groups` },
      { word: `${name} word`, help: "only here" },
    ],
    picture: { svg: SVG, caption: "Boxes of cupcakes" },
    example: { title: "", steps: ["10 × 3 = 30", "2 × 3 = 6"] },
    try_it: [
      {
        q: `${name} question one?`,
        answer: `${name} answer one`,
        explanation: `${name} explanation one`,
        hints: extra.hints ?? [],
        options: ["30", "36"],
      },
      { q: `${name} question two?`, answer: "", explanation: "", hints: [], lines: 2 },
    ],
    think: extra.think ?? [`${name} think prompt`],
    audio: extra.audio,
  };
}

export const PACK = {
  meta: { title: "Equal Groups", subject: "Mathematics", grade: 4, board: "NCERT", language: "en", slug: "equal-groups" },
  symbols: { curiosity: "square", scaffolded: "triangle", accessible: "circle" },
  tiers: {
    curiosity: tier("Curious", {
      think: ["Curious think one?", "Curious think two?"],
      audio: "A puzzle for you. [pause]",
    }),
    scaffolded: tier("Steps", {
      hints: ["Count the groups first."],
      audio: "Step by step we count. [pause]",
    }),
    accessible: tier("Easy", {
      audio: "Hello! Today we count. [pause]\nHow many? [long pause]\nForty!",
    }),
  },
  exit_ticket: {
    a: [{ q: "Slip A question?", options: ["15", "50"], answer: "50" }],
    b: [{ q: "Slip B question?", options: ["16", "60"], answer: "60" }],
  },
  teacher: {
    source_summary: "NCERT Class 4 Maths, chapter 9.",
    unsure: [],
    enrichment: ["The bus question goes beyond the book."],
    notes: ["All three handouts use the same picture."],
  },
};

export function lessonDetail(overrides: Record<string, unknown> = {}) {
  return {
    id: 7,
    title: "Equal Groups",
    board: "NCERT",
    grade: 4,
    subject: "maths",
    subject_name: "Mathematics",
    language: "en",
    source: "preset",
    status: "generated",
    created_at: "2026-12-26T09:00:00Z",
    updated_at: "2026-12-26T09:00:00Z",
    published_to: [],
    chapter_id: "ncert-demm109",
    chapter_part: 1,
    has_image: false,
    source_text: "",
    source_unsure: [],
    pack: PACK,
    report: {
      errors: [],
      warnings: [],
      please_check: [{ kind: "enrichment", message: "The bus question goes beyond the book." }],
    },
    generated_by: "ready-made",
    generation_ms: 3,
    approved_at: null,
    ...overrides,
  };
}
