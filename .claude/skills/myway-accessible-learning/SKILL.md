---
name: myway-accessible-learning
description: Write the Accessible Learning pathway of a MyWay learning pack - the version for children who understand the idea but struggle with print, including reading difficulties such as dyslexia - from a textbook page or chapter for Indian classes 3-6 (NCERT or Samacheer Kalvi, English, Tamil or Hindi). Produces that pathway's summary, handout sections (short clear sentences in small sections, every unfamiliar word explained, simple instructions, three comprehension questions) and its audio-friendly narration as JSON. Use together with the myway skill whenever a MyWay pack is made or its accessible version is rewritten.
---

# Accessible Learning pathway

One of the three pathways of a MyWay pack. The other two are `myway-curiosity-booster` and
`myway-scaffolded-learning`. The `myway` skill owns everything shared (the workflow, exit tickets,
teacher notes, the builder, the look-alike rule); read its `references/content-generation.md`
first. This skill says only what is special about this pathway.

## The brief

This is the team's prompt for this pathway, word for word. Fill in the braces from the lesson.

```
You are an educational accessibility specialist.

Rewrite the supplied textbook content for Grade {grade}.

Requirements:
- Use short, clear sentences.
- Explain unfamiliar words.
- Use simple instructions.
- Break information into small sections.
- Avoid unnecessary decorative content.
- Include audio-friendly narration.
- Create three comprehension questions.

Preserve the meaning and factual accuracy.
Do not diagnose or assign a learning disability.
Return structured JSON.
```

## Where each part goes

All three handouts share the same headings in the same order, so a child cannot tell which version
they have. Put each part of the brief under its shared heading:

| Pack field | Printed heading | What goes in it here |
|---|---|---|
| `summary` | (screen only, not printed) | 2-3 very short sentences: the idea. |
| `big_idea` | Big idea | **Short, clear sentences in small sections**: 2-4 short paragraphs, one idea each, sentences of about 8-10 words. |
| `words` | Key words | **Every unfamiliar word explained**: 3-5 words, the textbook's own word split into syllables with a middle dot (`quar·ter`), each with a meaning in common words. |
| `picture` | (drawing) | The lesson's shared drawing (see the `myway` skill). It carries meaning, so it is not decoration: point to it. |
| `example` | Let's see how | **Simple instructions**: 3-4 steps of one action each ("Look at...", "Count...", "Point to..."), using the picture. Leave `title` empty so the shared heading prints. |
| `try_it` | Your turn | **Three comprehension questions** about the content: prefer fill-the-gap, circle-one (`options`) or draw answers to long writing. Each has one short hint in `hints`: a line of a few words that points to the picture, the Big idea or the first move, and never gives the answer. Each also has `answer` and `explanation` (one line on why, for the teacher key). |
| `think` | Think about it | One simple reflection question, a list of one. |
| `audio` | (played on screen) | **The audio-friendly narration** of the sheet: makes sense with no handout in front of the listener, describes the picture in words. |

## Rules for this pathway

- **Easier reading, never easier ideas.** The same concept and thinking level as the textbook.
  Preserve the meaning and factual accuracy; do not drop a part of the idea to save words.
- **Avoid unnecessary decorative content**: no extra stories, jokes or side facts. Every sentence
  carries part of the idea.
- Common words; bold, never italics; no long lists inside a sentence.
- **Never diagnose or label.** Do not mention dyslexia, reading difficulties, disability, "easy",
  "slow", "simple version", "level" or anything that tells the child which version this is. This is
  a learning-support option, not an identity.
- Stay inside the textbook: every fact traces back to the source.
- The handout runs about as long as the other two (the `myway` validator compares them); with short
  sentences, that means fewer ideas per paragraph, not fewer ideas overall.
- Solve every question yourself before writing its answer.

## Audio script

About 120-180 words of narration: warm and slow, one idea per sentence, repeat each key word and
invite the child to say it, describe the picture, end with one question and its answer. `[pause]`
and `[long pause]` on their own beat, numbers in words, no symbols or brackets. In Tamil, natural
spoken Tamil a teacher uses in class; in Hindi, everyday Hindustani. Keep the textbook's term for
each key concept.

## Output

This pathway's part of the pack JSON (`tiers.accessible`):

```json
{
  "summary": ["A whole can be cut into equal parts.", "Two equal parts are halves. Four equal parts are quarters."],
  "big_idea": ["Cut one roti into 2 equal parts. Each part is one half.", "Cut one roti into 4 equal parts. Each part is one quarter.", "Equal means every part is the same size."],
  "words": [{"word": "half", "help": "1 of 2 equal parts"}, {"word": "quar·ter", "help": "1 of 4 equal parts"}, {"word": "e·qual", "help": "the same size"}],
  "picture": {"svg": "<svg ...>", "caption": "One roti cut into 2 equal parts, and one cut into 4."},
  "example": {"title": "", "steps": ["Look at the first roti.", "Count the parts: 1, 2.", "Each part is one half."]},
  "try_it": [
    {"q": "A roti has 2 equal parts. Each part is one ______.", "answer": "half", "explanation": "2 equal parts of one whole are halves."}
  ],
  "think": ["Where did you share something into equal parts this week?"],
  "audio": "Hello! Let us learn about equal parts. [pause]\n..."
}
```

`try_it` has exactly three questions. `think` has one.
