---
name: myway-curiosity-booster
description: Write the Curiosity Booster pathway of a MyWay learning pack - the version for children who finish early and want more - from a textbook page or chapter for Indian classes 3-6 (NCERT or Samacheer Kalvi, English, Tamil or Hindi). Produces that pathway's summary, handout sections (real-world connection, hands-on activity, three application questions, two curiosity questions, expected answers) and its audio script as JSON. Use together with the myway skill whenever a MyWay pack is made or its curiosity version is rewritten.
---

# Curiosity Booster pathway

One of the three pathways of a MyWay pack. The other two are `myway-scaffolded-learning` and
`myway-accessible-learning`. The `myway` skill owns everything shared (the workflow, exit tickets,
teacher notes, the builder, the look-alike rule); read its `references/content-generation.md`
first. This skill says only what is special about this pathway.

## The brief

This is the team's prompt for this pathway, word for word. Fill in the braces from the lesson.

```
You are an experienced Indian primary-school educator.

Based only on the supplied textbook content, create an
enrichment worksheet for Grade {grade}.

Subject: {subject}
Chapter: {chapter}
Language: {language}

Include:
- A real-world connection.
- Two curiosity-provoking questions.
- One hands-on activity.
- Three application-based questions.
- Expected answers.

Use age-appropriate language.
Do not introduce unsupported textbook facts.
Return structured JSON.
```

## Where each part goes

All three handouts share the same headings in the same order, so a child cannot tell which version
they have. Put each part of the brief under its shared heading:

| Pack field | Printed heading | What goes in it here |
|---|---|---|
| `summary` | (screen only, not printed) | 2-3 sentences: the idea, and why it is worth being curious about. |
| `big_idea` | Big idea | **The real-world connection**: where the child meets this idea in daily life, then the idea itself, stated precisely. |
| `words` | Key words | 3-4 key terms, using the textbook's own word, each with a short meaning. |
| `picture` | (drawing) | The lesson's shared drawing (see the `myway` skill). |
| `example` | Let's see how | **The hands-on activity**: 3-5 steps a child can do in class or at home with everyday things (paper, string, coins, water, seeds), ending with what to notice. Leave `title` empty so the shared heading prints. |
| `try_it` | Your turn | **Three application-based questions**: use the idea in a new everyday situation. Each has `answer` (the expected answer) and `explanation` (one line on why, for the teacher key). No `hints`. |
| `think` | Think about it | **The two curiosity-provoking questions**: "why", "what if" or "what next" questions with no single right answer, written as a list of two. |
| `audio` | (played on screen) | A short story or puzzle that carries the idea somewhere new, ending on a question to try at home. |

## Rules for this pathway

- **Depth, not volume.** The same core idea as the textbook, pushed outward: reasons, comparisons,
  patterns, the next case. Not harder arithmetic, and not more questions than the others.
- **Stay inside the textbook.** The real-world connection and the activity may use everyday
  experience every child shares, but add no new facts. If something goes beyond the page, list it
  under `teacher.enrichment` (shared part of the pack); if you are not sure of it, make it a
  question for the child to find out instead of a statement.
- **Safe activities only**: no flames, sharp tools, electricity from the mains, chemicals or
  tasting. Everyday things a poor school or home has.
- Age-appropriate words for the class. The handout runs about as long as the other two (the
  `myway` validator compares them).
- Never mention the pathway, "booster", "advanced", "gifted", "level" or anything that tells the
  child which version this is.
- Solve every question yourself before writing its answer.

## Audio script

About 120-180 words, written for the ear: one idea per sentence, `[pause]` and `[long pause]` on
their own beat, numbers and fractions in words ("one half", not "1/2"), no symbols or brackets. In
Tamil, natural spoken Tamil a teacher uses in class; in Hindi, everyday Hindustani. Keep the
textbook's term for each key concept.

## Output

This pathway's part of the pack JSON (`tiers.curiosity`):

```json
{
  "summary": ["When things are shared fairly, every part is the same size.", "Fractions give each part a name - and you share things fairly every day."],
  "big_idea": ["At lunch you split a roti with a friend so that both pieces are the same. Those two equal parts are halves.", "A fraction names equal parts of a whole: 2 equal parts are halves, 4 equal parts are quarters."],
  "words": [{"word": "half", "help": "1 of 2 equal parts"}, {"word": "quarter", "help": "1 of 4 equal parts"}],
  "picture": {"svg": "<svg ...>", "caption": "One roti cut into 2 equal parts, and one cut into 4."},
  "example": {"title": "", "steps": ["Take a square of paper.", "Fold it in half. Open it: 2 equal parts.", "Fold it in half again. Open it: how many equal parts now?", "Notice: each fold makes the parts smaller."]},
  "try_it": [
    {"q": "Four friends share one chikki bar equally. What part does each get?", "answer": "One quarter", "explanation": "One whole shared into 4 equal parts gives quarters."}
  ],
  "think": ["Why do the parts get smaller when there are more of them?", "What if the parts were not equal - could we still call one a half?"],
  "audio": "Here is a puzzle for curious minds. [pause]\n..."
}
```

`try_it` has exactly three questions. `think` has exactly two.
