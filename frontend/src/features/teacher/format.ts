const DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** A date the way Indian teachers write it: 24 Dec 2026. */
export function formatDate(iso: string) {
  return DATE.format(new Date(iso));
}
