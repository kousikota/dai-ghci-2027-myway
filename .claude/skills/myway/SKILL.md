---
name: myway
description: Engineering skill for building MyWay, an AI-powered differentiated learning platform for Indian classrooms (Grades 3-6, Samacheer Kalvi and NCERT, in English, Tamil and Hindi), built for the GHCI hackathon on free and open-source models. Use when designing, implementing, testing, reviewing, or extending MyWay features - teacher and student sign-in, image upload and text extraction, the preset chapter library, the three learning pathways (Curiosity Booster, Scaffolded Learning, Accessible Learning), visuals, audio, exit tickets, print and download, publishing to a class, the student screen or teacher reports. Also use when the team shares a textbook page and wants a differentiated worksheet pack made by hand.
---

# MyWay Engineering Skill

## 1. Product Context

MyWay is an AI-powered classroom differentiation platform that transforms textbook content into personalised learning pathways.

The initial target audience is teachers and Grade 3–6 students in Indian classrooms.

The initial curriculum scope includes:
- Tamil Nadu State Board (Samacheer Kalvi)
- NCERT
- English, Tamil and Hindi, all in P0, built in that order.

MyWay should help teachers create different learning experiences from the same curriculum content.

A teacher starts from either:
- **An image**: a photo or scan of a textbook page, blackboard, handwritten notes or any other printed material.
- **A preset chapter**: chosen from dropdowns (board, grade, subject, chapter) and loaded from MyWay's stored chapter library.

This is a GHCI hackathon prototype. Use only free and open-source models and services: no paid APIs and no paid tiers. See section 5 and `references/providers.md`.

### Core learning pathways

1. Curiosity Booster
   - Enrichment activities.
   - Real-world examples.
   - Creative questions.
   - Application-based exercises.

2. Scaffolded Learning
   - Smaller learning steps.
   - Simple explanations.
   - Guided examples built on local, everyday analogies (sharing rotis, market coins, bus tickets).
   - A confidence-building first question, then hints and progressive practice.

3. Accessible Learning
   - Short instructions and short sentences.
   - Simple vocabulary at the right reading level for the class.
   - Syllable (phonics) guides for new or long words.
   - Visual cues: look, count, point, circle.
   - Audio-supported instructions.

Every pathway includes visuals: they make the material attractive and easier to follow for every child.

Never diagnose dyslexia or label a student as a slow learner. These are learning-support options, not student identities.

### Pathway names by audience

| Where | Names used |
|---|---|
| Pitch (explaining the idea only) | Curiosity-Booster, Slow-Learner Scaffolded, Dyslexia-Friendly |
| Teacher screens, teacher key, code | Curiosity Booster, Scaffolded Learning, Accessible Learning |
| Student screens | Names that describe the activity, not the child: "Explore more", "Step by step", "Read and listen". Final in English; Tamil and Hindi versions to be agreed |
| Printed handouts | No name: only the neutral symbol at the top |

Never show the pitch names in the product.

On screen each version has its own colour (blue, amber, purple), on both student and teacher
screens. Printed handouts never do: colour there belongs to a section, so the three still look alike.

## 2. Product Principles

Always follow these principles:

- Teacher-first, student-enabled experience.
- No student device required: content reaches children on paper, on a classroom screen, or on a parent's phone at home.
- Students choose: on screen a student can open any or all of the three versions of a topic.
- Print-first design for classrooms with limited devices.
- Look-alike printed handouts: the three pathways share one layout (the accessible, dyslexia-friendly one, for everybody) and differ only in content and a small neutral symbol at the top, so a teacher can hand out different versions without singling anyone out.
- Mobile-friendly and responsive interface.
- Minimal, pseudonymous student data: see section 7.
- Teacher review before generated content is printed or published.
- Curriculum-grounded AI generation.
- Support regional languages and audio.
- Free and open-source models only, kept replaceable behind interfaces.
- Build for low bandwidth: compress images on the device before upload, keep pages light, use compressed audio, and let users download content for offline use.

## 3. Primary User Journeys

### Teacher journey

1. Teacher signs in with email and password.
2. Starts a lesson from one form with two modes:
   - **A chapter**: board, class (3-6), subject, chapter and language. A lesson teaches one part
     of a chapter: the form says which part and what it covers, and where a chapter has several
     prepared lessons the teacher picks the part. The content is made in the same step.
   - **A photo** (upload or camera): the teacher's own class, such as 4A, which gives the board and
     the grade (each class has a board), then subject and language. The board and grade cannot be
     read from a photo, so they are never guessed. A teacher with no classes picks board and grade.
     The one exception is a photo the demo already knows (section 5): its chapter is certain, so
     the lesson takes that chapter's board, class and subject.
3. For a photo: on the review page the teacher checks the text read from it, with unsure parts
   highlighted, gives the lesson a title, and may say which library chapter the page is from. Then
   "Make the content".
4. The three learning pathways are made, with visuals, exit tickets and audio.
5. Teacher previews the material: summary, worksheet and audio for each version, the exit tickets
   and the teacher key. (Editing the content on screen is not built yet; the API accepts edits.)
6. Teacher then does any of:
   - **Print**: chooses any combination of the three handouts, the exit tickets and the teacher key.
   - **Download**: PDF, through the browser's print. (MP3 is dropped for the prototype.)
   - **Publish** (teachers only): ticks their classes. Only the sections of the lesson's own class
     number are offered (a Class 4 lesson: 4A and 4B, never 3A or 6B), and the server refuses any
     other; those on the lesson's board are ticked to start with. **Publishing is the teacher's approval**: it runs the content checks,
     and there is no separate approve step on screen. While a lesson is shared it cannot be changed.
   - **Stop sharing**, per class, after a confirm step. That class no longer sees the lesson; its
     exit-ticket answers are kept and show again if the lesson is shared again. With no class left,
     the lesson can be changed again, and is checked again when next published.
7. Teacher reviews exit-ticket results on the lesson page, per class: how many answered each slip,
   each question with its answer and how many got it right, how each slip felt (easy, okay or
   hard), each student's answers, and who "may need help" (fewer than half right on the slip
   answered after the lesson).

**Moving around.** The teacher's home and "Manage students" pages have a narrow strip of icons
down the left (along the top on a narrow screen), in this order: Make a new lesson, Recent lessons,
Your classes, Manage students. Each icon names itself on hover or focus, and the one for the page
on screen is marked. The first three are views of the home page, one at a time, so nothing sits
below a long form: "Make a new lesson" is what a teacher sees after signing in; "Recent lessons"
lists lessons by subject, each subject opening and closing; "Your classes" shows each class with
its students' usernames. A lesson's own page has a back link in place of the strip. The round
account button at the top right is separate: it shows who is signed in, Change password and Sign
out, and does not lead to other pages.

**Notes name versions, not shapes.** In "Please check before using" and in the teacher key's
notes, a note written as "Square handout: ..." or "the circle handout's first question" is shown
with the version's name, looked up from that lesson's own shapes, because which shape is which
changes from lesson to lesson.

A new lesson made from the same chapter is a separate lesson: it never overwrites one already
shared. To replace a lesson, the teacher stops sharing the old one.

### Student journey

Students use a classroom device or a parent's phone; no student needs their own device.

1. Student signs in with a username and password. The username is grade, section and roll number, such as `4A24`.
2. Student sees "My progress" (a bar and "N of M lessons finished") and "My trail": the lessons
   published to their class under three tabs, New, In progress and Finished, grouped by subject
   and then by chapter. A lesson is finished when both of its slips are answered. A Tamil or Hindi
   lesson appears under its own title and chapter name (the pack's `meta.title` and
   `meta.chapter`); the teacher's list keeps the English names.
3. Student opens a lesson and follows three numbered steps: "Before you start", "Pick a trail"
   (any or all of the three versions) and "When you finish". The words "exit ticket" are not shown
   to students. Each version has "Listen" (the device's voice, with "Show the words" to open and
   close the text), a short summary and the worksheet with its hints.
4. Student prints the worksheet, or saves it as a PDF, on one A4 page.
5. Student answers the exit tickets on screen: "Before you start" (after reading the textbook page)
   and "When you finish" (after a version). Each slip is answered once, every question needs an
   answer, and the child is told "It is not a test". Answers are not marked for the child.
   Under the questions, "How did this feel?" offers three faces (Easy, Okay, Hard), as on the
   printed slip. Choosing one is optional and is not one of the two questions. The teacher's
   results show the count of each face per slip and each child's choice: this is the measure of
   reading confidence, before and after.
6. Application provides supportive hints and feedback (P1).

Words on student screens follow the same rule as the handouts: never an answer, a pathway name, a
level or the symbol mapping.

## 4. MVP Scope

The prototype's demo accounts are seeded by a script. A teacher can also add students on screen (see P1); the rest of roster management is not in P0.

### P0 — Must have

- Sign-in: teachers with email and password; students with a username (`<grade><section><roll>`, generated automatically) and password. Accounts are seeded by a script.
- Image upload (textbook, blackboard, notes or other material), with compression on the device.
- Preset chapter library, selected from dropdowns (board, grade, subject, chapter): the real NCERT Class 3-6 chapters, with their text downloaded once and kept off git (the books are copyright); Samacheer Kalvi placeholders until its books are added.
- Text extraction with unreadable parts flagged, and teacher correction. A photo lesson can be linked to a library chapter of the same board, class and subject, so its prepared content is used.
- Three differentiated pathways, each complete on its own: a summary, a handout with visuals, and an audio script.
- Exit tickets: two questions before and two after, the same for every version.
- One audio track per pathway: a story or puzzle (curiosity), a step-by-step walkthrough (scaffolded) and a narration of the sheet (accessible), as scripts and MP3 files. (Prototype: scripts read aloud by the browser's voice; no MP3.)
- Content validation, with a "please check" list for the teacher.
- Generated content preview, editing and approval. (Prototype: preview on screen; editing through the API only; approval happens on publish.)
- Print, choosing parts: handouts, exit tickets, teacher key.
- Download, choosing format: PDF, MP3 or both. Available to teachers and students. (Prototype: PDF only.)
- Publish a topic to one or more classes, and stop sharing it with a class (teacher only).
- Student screen: published topics, all three versions, audio player, print and download, exit tickets.
- Teacher results view: exit-ticket answers per topic and class, by student username.
- English, Tamil and Hindi. (Prototype: lesson content in all three; the screens' own words in English.)

Not built yet in the prototype: recording which version a student opened, deleting a draft lesson
in the app, and the end-to-end browser tests.

### P1 — High value

- Teacher creates, edits and deletes student accounts, and resets passwords (the class roster). (Prototype: creating, and giving a student a new password; no editing or deleting. On the "Manage students" page the teacher gives class, section, roll number and a password; the username is made from the first three, a section the teacher does not have yet is added, and no name is asked for. The password is shown once. A second panel, "Change a student's password", is for a child who forgot theirs: the teacher chooses the class, then the student, and sets a new password, also shown once.)
- Account menu: a round user button at the top of the teacher's and the student's pages opens a panel with their own details and Sign out. Teacher: name, email, number of classes and students. Student: username, class, section and roll number, never a name. Both can change their own password there, by giving the current one; they stay signed in.
- Paper exit-ticket tallies entered by the teacher.
- Question-level hints and feedback on the student screen.
- Teacher dashboard: before and after exit-ticket results per topic and per version.
- Next-topic suggestions: rule-based prompts from exit-ticket results; the teacher decides.
- Curriculum grounding: retrieve related content from the stored chapter library.
- Figures cropped from the source image.

### P2 — Future enhancements

- Voice tutor: speech-to-text reading practice that adapts to the child's pace.
- Offline-first app with local caching.
- More Indian languages.
- Advanced learning analytics.
- Curriculum-wide content indexing.
- Multi-school support (a school code in usernames).

Do not implement P2 features before the P0 workflow works end to end.

## 5. Architecture Guidelines

Use a modular architecture.

### Frontend

- React.
- TypeScript.
- Reusable UI components.
- Separate teacher and student experiences.
- API calls through a central service layer.
- Accessible and responsive components.
- Images are resized and compressed in the browser before upload.

### Backend

- Python.
- FastAPI.
- Pydantic schemas.
- Separate API, service and data layers.
- Explicit validation and error handling.
- SQLite and a local files folder for the prototype.
- Role-based access: teacher and student sessions are separate. Every query is scoped to the signed-in teacher's classes or the signed-in student's class.
- Passwords stored only as Argon2 hashes.
- Heavy model work (speech generation, local OCR) runs in a separate worker process with its own dependencies, so the API stays light and responsive. (A real product only: the prototype runs no model; see below.)

### AI services

Keep AI functionality separate from API route handlers.

Suggested services:

- DocumentIngestionService
- TextExtractionService
- CurriculumContextService (preset chapter library)
- LearningPathwayGenerator
- VisualGenerationService
- ContentValidationService
- SpeechGenerationService
- ExportService (print selection, PDF, MP3)
- PublishingService (publishing a topic to a class)
- LearningFeedbackService

Use provider interfaces so OCR, LLM, speech and speech-to-text providers can be replaced without rewriting business logic.

### Providers: free and open source only

- Use only models with free, open weights that run on our own machine, or free tiers of hosted services that need no payment details.
- Do not use any paid API, paid tier or pay-as-you-go plan, even for small amounts. This rules out the Sarvam AI and Bodhan AI hosted APIs and the Claude API.
- Before using a free-tier hosted service, confirm two things: that it receives no student data (only textbook content), and what its terms say about using that content for training.
- Check each model's licence before use and record it in `references/providers.md`.
- Candidate models, the comparison to run, and the current decision are in `references/providers.md`. Re-verify documentation before integrating.

### The prototype: ready-made content

The team laptop is an office machine where no AI model may be installed and no hosted AI service
called. So for the hackathon prototype:
- **Content** is made ahead of time with Claude Code and this skill (`references/content-generation.md`), saved as `backend/data/packs/<chapter id>.<language>.json`, and served by Generate. Packs are adapted from copyright books, so they are never committed. Each must pass the app's validator, copy no run of 10 or more words from the book, and be reviewed; Tamil and Hindi packs also need a native speaker's read. The one exception to "never committed" is `backend/app/library/sample_packs/`: lessons for four Samacheer Kalvi sample chapters in English, Tamil and Hindi, whose texts the team wrote itself, so that a fresh copy of the public repository has real content.
- **Photos**: the demo photos are prepared ahead of time and listed in `backend/data/demo_photos/library.json` with the text on the page and the library chapter it is from. An uploaded copy is recognised by a picture fingerprint (resized or re-saved copies match; a different photograph of the same page does not). A recognised photo brings its text and title, is linked to its chapter and takes the chapter's board, class and subject, whatever was chosen on the form. A known page that is not from a library chapter, such as another publisher's textbook, carries its own pack in the photo library; its lesson keeps the class and subject chosen on the form. Any other photo of a page from a prepared chapter uses that chapter's pack once the teacher links it on the review page.
- **One lesson is one part of a chapter.** A worksheet is one A4 page and a lesson is about one class period, so a pack teaches one idea, never a whole chapter (a chapter can run to 20 pages). Each pack says which part it teaches in `meta.part` (a short name, such as "Groups and tens") and `meta.covers` (one line on what is in it and, where useful, what is not), both in English for the teacher. The teacher sees these when choosing a chapter, and the lesson is titled "Chapter: part". A chapter can have up to 9 prepared lessons: part 1 is `<chapter id>.<language>.json` and parts 2 to 9 are `<chapter id>.<part>.<language>.json`; the teacher picks the part they are teaching. Equal Groups (class 4) has all six of its parts, each in English, Tamil and Hindi; the other demo chapters have one part each.
- **Demo mode** (`MYWAY_READY_MADE_ONLY=true`): a chapter with no pack in the chosen language is refused before a draft lesson is made, so no dead-end drafts appear; a photo with no linked chapter is refused at "Make the content", with a message that says to choose a chapter marked "(ready)".
- **Audio**: the browser's built-in voices read the scripts. MP3 download is dropped for the prototype.
- The app keeps its provider interfaces, so a real product can switch to the open-weight models in `references/providers.md`.

## 6. AI Generation Requirements

Generated learning content must:

- Stay aligned with the supplied textbook content.
- Preserve important scientific and educational facts.
- Use age-appropriate language.
- Match the selected grade and subject.
- Generate meaningful differences between the three pathways.
- Avoid introducing unsupported facts.
- Return structured output that can be validated.
- Identify uncertain or unreadable source content.
- Be reviewed by the teacher before distribution.

Do not silently invent missing textbook content.

### Prompts

- Each pathway has its own prompt, built on a shared base prompt holding the common rules: grounding, language and register, the fixed section structure, question count, length range and the look-alike rule.
- The pathway prompts are the team's briefs, kept word for word in the skills `myway-curiosity-booster`, `myway-scaffolded-learning` and `myway-accessible-learning`, with the mapping of each brief onto the shared sections. Use those skills when writing packs by hand, and as the source of the prompt files.
- Generate the pathways in parallel where the provider's rate limit allows. Exit tickets are generated once, from the shared content, so they are the same for every version.
- ContentValidationService checks the three results against each other after generation: same sections, same number of questions, similar text length, and no words that reveal the pathway.
- Keep prompts in versioned files, not inline in code.

### Performance target

From a submitted image or a selected preset chapter to a reviewable draft pack in **60 seconds or less**. Measure it, and show progress while it runs. Audio files may finish in the background after the draft is shown.

### Learning pathway expectations

Curiosity Booster:
- Encourage exploration and critical thinking.
- Include practical examples.
- Include application-based questions.

Scaffolded Learning:
- Explain concepts in small steps.
- Provide worked examples using local, culturally familiar analogies, checked for accuracy and kept neutral across region, religion, diet and income.
- Start with a question nearly every child can answer.
- Offer hints before revealing answers.
- Progress from simple to more challenging questions.

Accessible Learning:
- Use concise sentences at the class's reading level.
- Same concepts and thinking level as the textbook; only the reading is easier.
- Add syllable guides for new or long words.
- Provide clear instructions and visual cues.
- Support audio.

All pathways:
- Include at least one simple, colourful visual: black outlines with light colour fills, so it still reads on a black-and-white photocopy. The teacher can replace or remove it.
- Handouts are colourful the same way (light colour behind dark text, one colour per section). Colour belongs to a section, never to a pathway, so all three handouts look alike.
- Classes 3-4 get more pictures (section icons, picture-like drawings); classes 5-6 keep the colours but only the lesson's own clean drawing, so pages do not feel babyish.

### Audio

Each pathway has its own track, in the topic's language:
- **Curiosity**: a short story or puzzle that takes the idea further.
- **Scaffolded**: a warm, slow walkthrough of the idea and the worked example.
- **Accessible**: a narration of the sheet, warm and slow, for children who struggle with the page or cannot see it well. It makes sense without the handout and describes the picture in words.

On screen, for teacher and student alike, a track plays in a one-row player: play or pause, a speed button that cycles 1x, 1.5x and 2x and takes effect while the audio plays, and a bar to move back or forward, with times estimated from the length of the text. The words shown beside it never include pause marks.

The detailed content standard (reading levels, local analogies, look-alike handouts, audio scripts, exit tickets, Tamil and Hindi register) is in `references/content-generation.md`. Read it before working on generation prompts, the output schema, validation, visuals, export or audio.

## 7. API and Data Guidelines

- Use typed request and response schemas.
- Validate uploaded file types and sizes.
- Do not expose API keys in frontend code.
- Keep provider credentials in environment variables.
- Never log sensitive student content unnecessarily.

### Accounts

- **Teacher:** email and password.
- **Student:** username and password. The username is `<grade><section><roll number>`, such as `4A24` or `6B17`, generated automatically when the account is created and unique in the prototype (one school). The teacher sets the first password.

### Student data: minimal and pseudonymous

A student is known to the server by their username. A name is stored only where a parent has consented.

| Stored on the server | Never stored |
|---|---|
| Username (grade, section, roll number) | Date of birth, gender, photo, voice |
| Password hash | Phone number, address, parent details |
| Owning teacher | Free-text notes about a child |
| Display name: only when parental consent is recorded for that student | Anything not needed for the teacher's reports |
| Exit-ticket answers per topic | |

Planned, not stored yet: which versions of a topic the student opened.

- **Names need consent.** Each student record has a consent flag, recorded by the teacher. Without it, the name field stays empty and screens show the username. The name is shown only on teacher screens and in teacher reports.
- **The prototype uses only fictional names and accounts,** clearly labelled as demo data. Never seed real children's names.
- **Visible only to the teacher.** Student usernames and results are visible only to the teacher who owns the class. They are never sent to an AI provider, logs or analytics.
- **Students see only their own class.** A student sees only topics published to their class, and only their own answers.
- **Students never receive the answers.** What the server sends a student has no answers, explanations, teacher notes, pathway names or symbol mapping; it is removed on the server, not hidden on the screen.
- **Stopping sharing keeps answers.** They belong to the student and the lesson, so they show again if the lesson is shared with that class again.
- **Photos** are served only to the teacher who uploaded them, and lose their metadata on upload.
- **Blackboard photos** may show children or name lists: never extract or store them.
- **Deletion.** Teachers can delete a student or a class, and all of its data goes with it.
- **Real pilot.** Before storing any real child's data, the pilot needs verifiable parental consent, a privacy notice, a retention period and a review against India's Digital Personal Data Protection Act 2023 and its Rules.

### Teacher key

The teacher key contains every answer and the symbol mapping. It is printable and downloadable by teachers only. Students get the handouts and exit tickets.

## 8. Testing Requirements

Every feature must include appropriate tests.

Backend:
- Unit tests for business logic, including username generation.
- API tests.
- Validation and error-handling tests.
- AI output schema tests.
- Look-alike tests: the three pathways have the same sections and question count, similar length, and no words that reveal the pathway.
- Access-control tests: a student sees only their own class's topics and their own answers; only teachers can publish, stop sharing or get the teacher key; a teacher sees only their own classes.
- Student-payload tests: nothing sent to a student contains an answer, an explanation, a teacher note, a pathway name or the symbol mapping.
- Publishing tests: a draft or a pack with errors cannot be published; stopping sharing hides the lesson, keeps the answers, and lets the lesson be changed once no class has it.
- Mock external AI providers.

Frontend:
- Component tests where appropriate.
- Form validation tests.
- API integration tests.
- Accessibility checks (axe) on each screen, including states such as a confirm step.
- Student screens: no pathway name or answer appears.

End-to-end:
- Teacher signs in, uploads an image, and selects a preset chapter.
- Generate three learning pathways.
- Review, edit and approve.
- Print and download, choosing the parts and formats.
- Publish to a class.
- Student signs in, opens versions, listens, downloads, and answers exit tickets.
- Teacher sees the results.

Do not depend on live model calls for ordinary automated test execution. Use deterministic fixtures and mocked providers.

## 9. Coding Standards

- Prefer small, reusable modules.
- Avoid unnecessary abstractions.
- Use meaningful names.
- Add type annotations.
- Document non-obvious decisions.
- Handle loading, empty and error states.
- Do not introduce breaking changes without explanation.
- Avoid duplicating business logic.
- Keep configuration outside source code.

## 10. AI Agent Working Agreement

Before implementing a feature:

1. Understand the requirement.
2. Inspect the existing repository.
3. Identify affected components.
4. Propose the implementation approach.
5. Identify dependencies and risks.
6. Define acceptance criteria.
7. Implement incrementally.
8. Add tests.
9. Run relevant checks.
10. Summarise changed files and outstanding issues.

Do not rewrite existing modules unnecessarily.

Do not assume an external provider offers a particular API. Verify provider capabilities and isolate integrations behind interfaces.

If requirements are ambiguous, state assumptions and ask for clarification when the ambiguity affects architecture, data or user experience.

## 11. Definition of Done

A feature is complete only when:

- Acceptance criteria are satisfied.
- Code follows the existing architecture.
- Relevant automated tests pass.
- Error and loading states are handled.
- Security and privacy implications are considered.
- Documentation is updated where necessary.
- The implementation can be demonstrated end to end.

## 12. Bundled Reference Material

| File | Use it for |
|---|---|
| `references/content-generation.md` | What good pathway content looks like, and how to make a pack by hand before the app exists. |
| `references/providers.md` | Free and open-source model candidates for each service, their licences and limits, the comparison to run, and the current decision. |
| `docs/implementation-plan.md` (repository root) | Architecture, repository structure, dependencies, milestones M0-M8 with acceptance criteria, risks, and the cost plan for a real product. Update it when a milestone's scope changes. |
| `scripts/build_worksheets.py` | Working prototype of print export and content validation (equal sections, even length, no words that reveal the pathway). Port its checks into `ContentValidationService`, not its HTML into the frontend. |
| `assets/example-spec.json` | A complete three-pathway example. Use it as a deterministic test fixture and as a starting point for the Pydantic output schema. |

Run the prototype from the repository root (use `py` on Windows if `python` is not found):

```
python .claude/skills/myway/scripts/build_worksheets.py .claude/skills/myway/assets/example-spec.json --out <output-folder>
```
