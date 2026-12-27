// Laying out printed pages: shared by the teacher's sheets and a student's worksheet.

const START_POINTS = 12.5;
/** Smallest text size tried, in points. */
const MIN_POINTS = 10;
/** Room left at the bottom, in px, because print layout can come out a little taller. */
const SAFETY_PX = 30;

/**
 * Make each child's page fit one A4 sheet: shrink its text half a point at a time, then its
 * drawing. The teacher key may run on to a second page.
 */
export function fitPages() {
  const pages = document.querySelectorAll<HTMLElement>(".print-root .print-page:not(.print-key)");
  for (const page of pages) {
    const sheet = parseFloat(getComputedStyle(page).minHeight);
    const picture = page.querySelector<HTMLElement>(".handout-picture img");
    page.style.fontSize = "";
    if (picture) picture.style.maxHeight = "";
    for (const element of page.querySelectorAll<HTMLElement>(".handout"))
      element.style.lineHeight = "";
    // Measure the content itself, not the page's fixed minimum height.
    page.style.minHeight = "0";
    const tooTall = () => page.offsetHeight > sheet - SAFETY_PX;
    let points = START_POINTS;
    while (tooTall() && points > MIN_POINTS) {
      points -= 0.5;
      page.style.fontSize = `${points}pt`;
    }
    let pictureMm = 62;
    while (picture && tooTall() && pictureMm > 32) {
      pictureMm -= 6;
      picture.style.maxHeight = `${pictureMm}mm`;
    }
    // Last, close up the lines a little (Tamil and Hindi start with more room between them).
    const lines = page.querySelectorAll<HTMLElement>(".handout");
    let lineHeight = 1.55;
    while (tooTall() && lineHeight > 1.35) {
      lineHeight -= 0.05;
      for (const element of lines) element.style.lineHeight = lineHeight.toFixed(2);
    }
    page.style.minHeight = "";
  }
}

export async function decodeImages() {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>(".print-root img"));
  await Promise.all(images.map((image) => image.decode?.().catch(() => undefined)));
}
