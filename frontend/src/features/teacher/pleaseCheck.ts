import { PATHWAYS, type CheckItem, type PathwayKey } from "../../api/lessons";
import { PATHWAY_CODES, PATHWAY_NAMES } from "./packText";

/** What each kind of item on the teacher's "please check" list is about. */
export const CHECK_KINDS: Record<CheckItem["kind"], string> = {
  enrichment: "Goes beyond the textbook",
  unsure: "Could not be read",
  warning: "Noticed by the checks",
};

/** Problems first; what goes beyond the textbook is expected, so it comes last. */
export const CHECK_ORDER: CheckItem["kind"][] = ["unsure", "warning", "enrichment"];

const BY_CODE = Object.fromEntries(PATHWAYS.map((key) => [PATHWAY_CODES[key], key])) as Record<
  string,
  PathwayKey
>;
// A version's short code, with the shape some notes add after it: "CB", "CB (circle)".
const CODE = new RegExp(
  `\\b(${PATHWAYS.map((key) => PATHWAY_CODES[key]).join("|")})\\b(?:\\s*\\((?:circle|triangle|square|diamond|plus)\\))?`,
  "g",
);
// The checks name a version by its key at the start of a message: "curiosity: ...".
const KEY = new RegExp(`^(${PATHWAYS.join("|")}):`);

/** The versions an item is about; none when it is about the whole lesson. */
export function checkVersions(message: string): PathwayKey[] {
  const found = new Set<PathwayKey>();
  for (const match of message.matchAll(CODE)) found.add(BY_CODE[match[1]!]!);
  const key = KEY.exec(message);
  if (key) found.add(key[1] as PathwayKey);
  return PATHWAYS.filter((pathway) => found.has(pathway));
}

/** The item with each version's full name in place of its short code or key. */
export function checkText(message: string): string {
  return message
    .replace(KEY, (_, key: PathwayKey) => `${PATHWAY_NAMES[key]}:`)
    .replace(CODE, (_, code: string) => PATHWAY_NAMES[BY_CODE[code]!]);
}

/** Split "Curiosity Booster handout: the bus question" into its subject and the rest. */
export function checkParts(text: string): { lead: string | null; rest: string } {
  const at = text.indexOf(": ");
  if (at < 1 || at > 60) return { lead: null, rest: text };
  return { lead: text.slice(0, at), rest: text.slice(at + 2) };
}
