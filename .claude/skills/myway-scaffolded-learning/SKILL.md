---
name: myway-scaffolded-learning
description: Write the Scaffolded Learning pathway of a MyWay learning pack - the version for children who need smaller steps and more confidence - from a textbook page or chapter for Indian classes 3-6 (NCERT or Samacheer Kalvi, English, Tamil or Hindi). Produces that pathway's summary, handout sections (simple explanation, three small learning steps, one worked example, three guided practice questions with progressive hints, answers with explanations) and its audio script as JSON. Use together with the myway skill whenever a MyWay pack is made or its scaffolded version is rewritten.
---

# Scaffolded Learning pathway

One of the three pathways of a MyWay pack. The other two are `myway-curiosity-booster` and
`myway-accessible-learning`. The `myway` skill owns everything shared (the workflow, exit tickets,
teacher notes, the builder, the look-alike rule); read its `references/content-generation.md`
first. This skill says only what is special about this pathway.

## The brief

This is the team's prompt for this pathway, word for word. Fill in the braces from the lesson.

```
You are a patient primary-school teacher.

Simplify the supplied textbook content for Grade {grade}.

Create:
- A simple explanation.
- Three small learning steps.
- One worked example.
- Three guided practice questions.
- Progressive hints.
- Answers with explanations.

Start with basic understanding and gradually
increase difficulty.

Never remove essential curriculum concepts.
Return structured JSON.
```

## Where each part goes

All three handouts share the same headings in the same order, so a child cannot tell which version
they have. Put each part of the brief under its shared heading:

| Pack field | Printed heading | What goes in it here |
|---|---|---|
| `summary` | (screen only, not printed) | 2-3 sentences: the idea in plain words. |
| `big_idea` | Big idea | **The simple explanation**: start from something the child already knows, then the idea, one sentence at a time. |
| `words` | Key words | 3-4 key terms, using the textbook's own word, each with a short meaning. |
| `picture` | (drawing) | The lesson's shared drawing (see the `myway` skill). |
| `example` | Let's see how | **The three small learning steps, worked through one example**: each step teaches one small move and applies it to the same worked example, with every step shown; the last step reaches the answer. Leave `title` empty so the shared heading prints. |
| `try_it` | Your turn | **Three guided practice questions**, easiest first: the first one nearly every child can answer, then a little harder each time. Each has `hints` (**progressive hints**: 1-2 per question, the first a gentle nudge, the second a bigger step), `answer` and `explanation` (**answers with explanations**: one or two lines showing how, for the teacher key). |
| `think` | Think about it | One question, a list of one, that goes one step beyond the practice. |
| `audio` | (played on screen) | A step-by-step walkthrough of the idea and the worked example. |

## Rules for this pathway

- **Simplify the words, not the curriculum.** Every essential concept of the textbook content stays;
  only the path to it gets smaller steps.
- **Basic first, then build.** Order the big idea, the steps and the questions from easiest to
  hardest.
- **Everyday examples that are correct**: sharing rotis, coins at the market, bus tickets, a cricket
  score, water pots. Check the analogy really fits the concept. Keep examples neutral across region,
  religion, diet and income, and mix girls' and boys' names.
- **Hints help, never give away the answer.** The answer itself goes only in `answer`, which prints
  in the teacher key.
- Stay inside the textbook: every fact and worked answer traces back to the source.
- The handout runs about as long as the other two (the `myway` validator compares them).
- Never mention the pathway, "scaffold", "easy", "slow", "remedial", "level" or anything that tells
  the child which version this is.
- Solve every question yourself before writing its answer.

## Audio script

About 120-180 words, written for the ear: warm and slow, one idea per sentence, repeat the key term
and invite the child to say it, walk through the worked example, end with one question and its
answer. `[pause]` and `[long pause]` on their own beat, numbers in words, no symbols or brackets. In
Tamil, natural spoken Tamil a teacher uses in class; in Hindi, everyday Hindustani. Keep the
textbook's term for each key concept.

## Output

This pathway's part of the pack JSON (`tiers.scaffolded`):

```json
{
  "summary": ["When we cut a whole into equal parts, each part has a name.", "Two equal parts are halves; four equal parts are quarters."],
  "big_idea": ["Amma makes one roti. You share it with your friend.", "You cut it into 2 equal parts. Each part is one half."],
  "words": [{"word": "half", "help": "1 of 2 equal parts"}, {"word": "equal", "help": "the same size"}],
  "picture": {"svg": "<svg ...>", "caption": "One roti cut into 2 equal parts, and one cut into 4."},
  "example": {"title": "", "steps": ["Step 1: Start with 1 whole roti.", "Step 2: Cut it down the middle. Now there are 2 equal parts.", "Step 3: Take 1 part. You have one half of the roti."]},
  "try_it": [
    {"q": "One roti is cut into 2 equal parts. What is each part called?", "hints": ["Count the parts.", "2 equal parts are called halves."], "answer": "One half", "explanation": "2 equal parts of one whole are halves, so each part is one half."}
  ],
  "think": ["You have half a roti. Your friend has a quarter of the same roti. Who has more?"],
  "audio": "Hello! Today we will learn about halves. [pause]\n..."
}
```

`try_it` has exactly three questions, each with hints. `think` has one.
