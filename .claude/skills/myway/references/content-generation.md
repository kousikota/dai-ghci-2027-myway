# Content generation: one page in, a pack for every learner out

This is the content standard for MyWay's three learning pathways. Use it two ways:

- **As the target for the product.** `LearningPathwayGenerator` and `ContentValidationService`
  should produce and check content that meets these rules. `scripts/build_worksheets.py` is a
  working reference for the print export and for the checks the validator needs (same sections in
  every pathway, even text length, equal question counts, no words that reveal the pathway).
  `assets/example-spec.json` is a deterministic fixture for tests.
- **By hand, before the app exists.** When the team shares a page and asks for a pack, follow the
  workflow below and run the builder.

A teacher with 50 children and one dense textbook photographs a page. You hand back a pack they can
print or photocopy in black and white and use the same day, after the teacher has reviewed it.
Every child gets a handout that looks like everyone else's, and feels made for them.

The three pathways are learning-support options, not student identities. Never call a child
dyslexic or a slow learner, and never diagnose.

## What you produce

| File | For | What it is |
|---|---|---|
| `worksheet-<CODE>.html` x3 | students | Same layout, different content. Only the small shape at the top differs. CODE is CB, SL or AL (in the file name only, never on the sheet). |
| `exit-tickets.html` | students | Slip A (before) and slip B (after), 2 questions each, one page per symbol. |
| `teacher-key.html` | teacher only | Which symbol is which handout, each version's summary, answers with explanations, a counts-only tally sheet, the three audio scripts. |
| `audio-<CODE>.txt` x3 | any text-to-speech tool | One spoken-style script per version, 60-90 seconds each. |

Each version also has a short **summary** for the screen (the teacher's lesson page and, later, the
student's): every version is complete on its own, with its own summary, handout and audio.

You write the content as one JSON spec; `scripts/build_worksheets.py` turns it into the files. Use
the script every time instead of hand-writing HTML: one shared template is what guarantees the three
handouts look alike, and the script checks for things that would give a tier away.

## Workflow

### 0. One pack, one part of a chapter

A pack is one lesson: one idea, about one class period, on one A4 page per handout. A textbook
chapter is far bigger (often 15 to 20 pages), so never try to cover a whole chapter in one pack.
Split the chapter along its own sections, give each part its own pack, and say in `meta.part` and
`meta.covers` which part this one is. In `teacher.source_summary`, name the sections covered and
what is left for other packs. From a single photographed page, the pack covers that page.

### 1. Read the source and say what you read

Read the photo, scan or text closely. Handwriting, glare and cropped edges are normal.

- Transcribe what is there. Where a word or number is unreadable, do not guess: list it under
  `teacher.unsure` so the teacher can check. A wrong number on a maths handout reaches 50 children.
- Work out subject, class, board and language from the page. Ask the teacher only if you cannot tell
  and it changes the output (most often: which language the handouts should be in). Otherwise state
  your assumption in the reply and carry on; the teacher is short of time.
- Blackboard photos sometimes include children, names or a roll list. Ignore them completely; do not
  transcribe or mention them.

### 2. Stay inside the page

The textbook page is the ground truth. This is what keeps the pack free of invented facts.

- Every fact, definition and worked answer on the scaffolded and accessible handouts should
  trace back to the source. Rephrase and re-order freely; do not add new claims.
- Keep the textbook's own terms for key concepts (the Samacheer Kalvi or NCERT word, in the language
  the book uses), because that is what the exam and the teacher will use. Explain the term rather
  than replacing it.
- The curiosity handout and the Explore More audio may go beyond the page. Add only things you are
  sure of, list each one under `teacher.enrichment`, and where you are less than sure, turn it into a
  question for the child to investigate instead of stating it.
- Do not cite chapter or page numbers you cannot see. If the teacher supplies the chapter PDF or a
  syllabus file, read it and use it for grounding.
- Solve every question yourself before writing its answer in the spec.

### 3. Write the three versions

All three use the same sections in the same order, with about the same amount of text and the same
number of "Your turn" questions (three). The sections are fixed: `big_idea`, `words`, `picture`,
`example`, `try_it`, `think`. Leave a section out of all three or none. Each version also has a
`summary` and an `audio` script, which are not printed on the handout.

Each pathway is written from its own brief, kept in its own skill: **`myway-curiosity-booster`**,
**`myway-scaffolded-learning`** and **`myway-accessible-learning`**. Read all three before writing a
pack. Each skill holds the team's prompt for that pathway word for word and says which shared
heading each part of it goes under, so the briefs differ while the handouts still look alike:

| Heading | Curiosity Booster | Scaffolded Learning | Accessible Learning |
|---|---|---|---|
| `summary` (screen) | the idea and why it is interesting | the idea in plain words | the idea in very short sentences |
| Big idea | a real-world connection | a simple explanation | short sentences in small sections |
| Key words | key terms | key terms | every unfamiliar word explained, split into syllables |
| Let's see how | a hands-on activity | three small steps through one worked example | simple instructions |
| Your turn (3) | application questions | guided practice with progressive `hints` | comprehension questions, one short hint each |
| Think about it | two curiosity questions | one question a step further | one simple reflection |
| `audio` | a story or puzzle | a step-by-step walkthrough | a narration of the sheet |

Every question has an `answer` and an `explanation` (one or two lines on why), both for the teacher
key only. Two versions carry `hints`, printed under the question: scaffolded questions have one
or two that get stronger, and accessible questions have one very short hint (a few words that
point to the picture, the Big idea or the first move). Curiosity questions have none: they are
meant to stretch. A hint never gives the answer.

In the app, each pathway's skill is the pathway prompt, on top of a shared base prompt that carries
everything in this file that must match across the three (sections, question count, length,
grounding, language).

The look is deliberately the accessible (dyslexia-friendly) one for everybody: large clear sans-serif type, wide
spacing, short lines, left-aligned, bold instead of italics, dark text on a light background. That
layout helps every reader and costs the others nothing, and it is the reason the three sheets can be
truly identical in appearance. So the difference between tiers lives in the words, not the design.

Handouts are colourful, to draw children in, but still photocopy well: light colour fills behind
dark text and black outlines (the builder's colours follow the app's "Jungle Trail" design). Each
section has its own colour, the same on all three handouts; colour never marks a pathway.

Pictures by class: Classes 3-4 get more of them. The builder adds an icon to each section heading,
a sun and cloud in the title band and hills along the bottom, and the lesson's drawing should be
picture-like (cupcakes that look like cupcakes, not circles). Classes 5-6 keep the colours but
only the lesson's own drawing, kept clean and diagram-like, so the page does not feel babyish.

The paragraphs below are the short form; each pathway's skill has the full brief.

**Curiosity** - for children who finish early and want more.
The same core idea stated precisely, then pushed outward: a real-world link, a "why" or "what if",
a pattern to find. Questions ask for reasons, comparisons or the next case, not harder arithmetic or
more of the same. No extra volume; depth instead.

**Scaffolded** - for children who need more steps and more confidence.
One idea at a time. A worked example with every step shown, built on something from the child's own
day: sharing rotis, coins at the market, bus tickets, a cricket score, water pots. Check that the
analogy is actually correct for the concept. The first question should be one nearly every child
can answer, then build. Give a hint before the answer where a child may get stuck (put it in the
`hints` list of the question, one or two that get stronger; the answer stays in the teacher key). Keep analogies neutral across region, religion, diet and income, and mix
girls' and boys' names in stories.

**Accessible Learning** (spec key `accessible`) - for children who understand the idea but struggle
with the print, including children with reading difficulties such as dyslexia.
Same concept and same thinking level as the textbook; never easier ideas, only easier reading.
Sentences of about 8-10 words, one idea each. Common words. Break long or new words into syllables
in the `words` section with a middle dot (`quar·ter`). Lean on the picture: tell the child to look,
count, point. Prefer fill-the-gap, circle, or draw answers to long written ones.

Pitch reading level by class: around 150-200 words per handout for Classes 3-4, up to about 260 for
Classes 5-6, so each fits one A4 page.

On screen, students can open any of the three versions and see activity names such as "Step by
step" (SKILL.md section 1). Printed handouts carry no name at all. Nothing on a printed student page
may hint at the tier: no "easy", "advanced", "level", no tier names, no
reference to the symbol. Children decode labels fast, and one overheard "you got the slow sheet"
undoes the whole point. The shapes are neutral (circle, triangle, square, diamond, plus) and
carry no order. Pick a different symbol-to-tier mapping from the last pack if you know it.

**Picture.** Every handout has one: pictures draw children in and carry the idea for those who
struggle with print. Use one simple inline SVG line drawing with a black stroke and light, cheerful
fill colours (pale pink, yellow, sky blue, grass green, cardboard brown), so it is colourful on
screen and still clear on a black-and-white photocopy. Never let a colour carry meaning a grey copy
would lose. No text inside it except numbers or single labels. Use the same picture on
all three sheets unless a pathway clearly needs a different one, and keep the size the same. If a
drawing would be confusing, draw something simpler, such as objects to count or a labelled shape,
and note it for the teacher, who can replace or remove it.

### 4. Write the three audio scripts

Each version has its own `audio` script. They are read aloud by a text-to-speech engine, or by the
teacher, so write for the ear.

- **Curiosity**: a short story or puzzle that carries the idea somewhere new, ending on a question
  to try at home. Same grounding rule as the curiosity handout.
- **Scaffolded**: a warm, slow walkthrough of the idea and the worked example, step by step, ending
  with one question and its answer.
- **Accessible**: a narration of the sheet. It must make sense with no handout in front of the
  listener: describe the picture in words. One idea per sentence, repeat the key term, invite the
  child to say it, end with one question and its answer.
- About 120-180 words each. Mark pauses as `[pause]` and `[long pause]` on their own beat. No
  symbols, brackets, abbreviations or digits-with-units a voice would stumble on; write "one half",
  not "1/2".

Language: English, Tamil and Hindi are all in P0. The builder has headings for all three.
- **Tamil**: written and spoken Tamil differ a lot. Use natural spoken Tamil a teacher would use in
  class for the audio, and keep the textbook's term for each key concept. Handouts use simple
  written Tamil at the textbook's register.
- **Hindi**: everyday Hindustani, not heavily Sanskritised. Keep the NCERT term for key concepts.
- Write Tamil and Hindi in their own scripts, never transliterated. Split words for the syllable
  guide by whole syllable units (a consonant with its vowel sign stays together).
- If the teacher wants audio in a different language from the handout, write the `audio` scripts
  in that language; the handout language is set by `meta.language`.

### 5. Write the exit tickets

Two slips, two questions each, the same for every child whichever handout they have - that is what
makes the before/after comparison fair.

- Slip A is answered after reading the textbook page as usual; slip B after the handout. The two
  slips test the same core idea with different but equally hard questions (change the numbers or
  the example, not the skill).
- Keep the reading load tiny, so the ticket measures understanding of the topic and not reading
  ability. Multiple choice with three options, or a one-word answer, works best.
- Each slip also has three faces to circle for how it felt. The builder adds these.

### 6. Build, check, hand over

Write the spec to a file, then run (use `py` on Windows if `python` is not found):

```
python .claude/skills/myway/scripts/build_worksheets.py spec.json --out <output-folder>
```

Fix every ERROR and take each WARNING seriously (uneven text length, different question counts, or
a word that reveals the tier). Re-run until clean. If you can open or screenshot a page, check that
each handout fits on one sheet.

The pack is a draft until the teacher has reviewed it; say so. Then tell the teacher, briefly:
where the files are, what you assumed (class, board, language),
anything under "please check", and that `teacher-key.html` is the only place the symbols are
explained. Do not paste the worksheets back into the chat.

## Privacy: no student data, ever

The pack contains no student information and there is no name field on any page. The tally sheet
records counts per symbol, never who. If the teacher mentions children by name ("Priya needs the
easier one"), use that to help in conversation but keep names out of every file. Suggestions about
which handout to offer next topic are made at the level of patterns for the teacher to apply; the
teacher decides, topic by topic, and a handout is never a label for a child.

## Spec format

See `assets/example-spec.json` for a complete working example; copy its shape.

```
meta        title, subject, grade, board, language ("en" | "ta" | "hi"), slug,
            part (short name of the part of the chapter this pack teaches) and covers (one line
            on what it covers), both for the teacher and in English; and, in a Tamil or Hindi
            pack, chapter (the chapter's name in that language: students see it, with title)
symbols     curiosity / scaffolded / accessible -> circle | triangle | square | diamond | plus
labels      optional: override section headings (big_idea, words, example, try_it, think, hint, feel)
tiers       curiosity / scaffolded / accessible, each with:
              summary   list of 2-3 short sentences (screen only)
              big_idea  list of short paragraphs
              words     list of {word, help}
              picture   {svg, caption}
              example   {title, steps[]}   (leave title empty for the shared heading)
              try_it    3 x {q, answer, explanation, hints?, lines?, options?}
              think     list of closing prompts (curiosity 2, the others 1)
              audio     the version's script (plain text with [pause] marks)
exit_ticket a: [2 questions], b: [2 questions]   each {q, options?, answer}
teacher     source_summary, unsure[], enrichment[], notes[]
```

Section headings are built in for English, Tamil and Hindi. For any other language, supply `labels`
and set `meta.language` to the closest of the three for font handling, and tell the teacher that
language is outside the pilot.
