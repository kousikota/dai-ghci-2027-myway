import { useEffect } from "react";
import { createPortal } from "react-dom";

import { PATHWAYS, type Pack, type PathwayKey } from "../../api/lessons";
import { ShapeMark } from "../../components/ShapeMark";
import { PATHWAY_CODES, handoutLabels, type SheetKey } from "./packText";
import { Handout, Questions, TeacherKey } from "./Worksheets";

/**
 * The chosen sheets laid out as A4 pages, then the browser's print window, where the teacher
 * picks a printer or "Save as PDF". The pages are hidden on screen; when printing, only they
 * show. Page margins are zero so the browser prints no header or footer (which could show the
 * page title or address on a child's sheet).
 */
export function PrintSheets({
  pack,
  sheets,
  onDone,
}: {
  pack: Pack;
  sheets: SheetKey[];
  onDone: () => void;
}) {
  useEffect(() => {
    const title = document.title;
    // Also the suggested PDF file name. It never names a pathway.
    document.title = printName(pack, sheets);
    const done = () => onDone();
    window.addEventListener("afterprint", done);
    // Wait for the fonts and drawings, fit each page to A4, then open the print window.
    let cancelled = false;
    void (async () => {
      await decodeImages();
      // Fonts load only once text uses them: the first fit lays the pages out and so starts
      // loading them; fit again once they have arrived.
      fitPages();
      await document.fonts?.ready;
      if (cancelled) return;
      fitPages();
      window.print();
    })();
    return () => {
      cancelled = true;
      window.removeEventListener("afterprint", done);
      document.title = title;
    };
  }, [pack, sheets, onDone]);

  return createPortal(
    <div className="print-root" data-testid="print-root">
      {sheets.map((sheet) =>
        sheet === "exit" ? (
          PATHWAYS.map((pathway) => <ExitPage key={`exit-${pathway}`} pack={pack} pathway={pathway} />)
        ) : sheet === "key" ? (
          <div key="key" className="print-page print-key">
            <h1>{pack.meta.title}: teacher key</h1>
            <TeacherKey pack={pack} />
          </div>
        ) : (
          <div key={sheet} className="print-page">
            <Handout pack={pack} pathway={sheet} />
          </div>
        ),
      )}
    </div>,
    document.body,
  );
}

function printName(pack: Pack, sheets: SheetKey[]) {
  const title = pack.meta.title;
  if (sheets.length > 1) return `${title} - all sheets`;
  const sheet = sheets[0];
  if (sheet === "exit") return `${title} - exit tickets`;
  if (sheet === "key") return `${title} - teacher key`;
  return `${title} - worksheet ${sheet ? PATHWAY_CODES[sheet] : ""}`.trim();
}

const START_POINTS = 12.5;
/** Smallest text size tried, in points. */
const MIN_POINTS = 10;
/** Room left at the bottom, in px, because print layout can come out a little taller. */
const SAFETY_PX = 30;

/**
 * Make each child's page fit one A4 sheet: shrink its text half a point at a time, then its
 * drawing. The teacher key may run on to a second page.
 */
function fitPages() {
  const pages = document.querySelectorAll<HTMLElement>(".print-root .print-page:not(.print-key)");
  for (const page of pages) {
    const sheet = parseFloat(getComputedStyle(page).minHeight);
    const picture = page.querySelector<HTMLElement>(".handout-picture img");
    page.style.fontSize = "";
    if (picture) picture.style.maxHeight = "";
    for (const element of page.querySelectorAll<HTMLElement>(".handout")) element.style.lineHeight = "";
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

async function decodeImages() {
  const images = Array.from(document.querySelectorAll<HTMLImageElement>(".print-root img"));
  await Promise.all(images.map((image) => image.decode?.().catch(() => undefined)));
}

/** One pathway's two exit slips on a page, to cut apart. Each slip carries the shape at the top. */
function ExitPage({ pack, pathway }: { pack: Pack; pathway: PathwayKey }) {
  const labels = handoutLabels(pack);
  return (
    <div className="print-page print-slips">
      {(["a", "b"] as const).map((slip) => (
        <article key={slip} className="handout slip" lang={pack.meta.language}>
          <header className="handout-head">
            <span className="slip-tag" aria-hidden="true">
              {slip.toUpperCase()}
            </span>
            <h2>{pack.meta.title}</h2>
            <ShapeMark shape={pack.symbols[pathway]} size={30} />
          </header>
          <Questions questions={pack.exit_ticket[slip]} />
          <p className="slip-feel">{labels.feel} 🙂 😐 🙁</p>
        </article>
      ))}
    </div>
  );
}
