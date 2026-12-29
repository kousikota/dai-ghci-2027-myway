const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** A date the way Indian teachers write it: 24 Dec 2026. */
export function formatDate(iso: string) {
  return DATE.format(new Date(iso));
}

/** "1 class", "5 classes": a count with its word. */
export function countOf(count: number, one: string, many = `${one}s`) {
  return `${count} ${count === 1 ? one : many}`;
}
