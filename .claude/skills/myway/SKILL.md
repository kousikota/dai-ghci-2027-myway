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
| Student screens | Names that describe the activity, not the child: "Explore more", "Step by step", "Read and listen" (final wording and Tamil and Hindi versions to be agreed) |
| Printed handouts | No name: only the neutral symbol at the top |

Never show the pitch names in the product.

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
2. Starts from an image (upload or camera) or picks a preset chapter from the library.
3. Confirms grade, subject, chapter and language (pre-filled from the image where possible).
4. For an image: reviews the extracted text, with unreadable parts highlighted, and corrects it.
5. AI generates the three learning pathways, with visuals, exit tickets and audio.
6. Teacher previews, edits and approves the material.
7. Teacher then does any of:
   - **Print**: chooses any combination of the three handouts, the exit tickets and the teacher key.
   - **Download**: chooses PDF, audio (MP3) or both.
   - **Publish** (teachers only): makes the topic visible to a class, such as 4A.
8. Teacher reviews exit-ticket results for the class.

### Student journey

Students use a classroom device or a parent's phone; no student needs their own device.

1. Student signs in with a username and password. The username is grade, section and roll number, such as `4A24`.
2. Student sees the topics published to their class.
3. Student opens any or all of the three versions, and reads or listens.
4. Student prints, or downloads PDF, audio or both, to use offline.
5. Student answers the exit tickets on screen.
6. Application provides supportive hints and feedback (P1).

## 4. MVP Scope

The prototype has at most 3-5 users, seeded by a script. Roster management is not in P0.

### P0 — Must have

- Sign-in: teachers with email and password; students with a username (`<grade><section><roll>`, generated automatically) and password. Accounts are seeded by a script.
- Image upload (textbook, blackboard, notes or other material), with compression on the device.
- Preset chapter library, selected from dropdowns (board, grade, subject, chapter): the real NCERT Class 3-6 chapters, with their text downloaded once and kept off git (the books are copyright); Samacheer Kalvi placeholders until its books are added.
- Text extraction with unreadable parts flagged, and teacher correction.
- Three differentiated pathways, each complete on its own: a summary, a handout with visuals, and an audio script.
- Exit tickets: two questions before and two after, the same for every version.
- One audio track per pathway: a story or puzzle (curiosity), a step-by-step walkthrough (scaffolded) and a narration of the sheet (accessible), as scripts and MP3 files. (Prototype: scripts read aloud by the browser's voice; no MP3.)
- Content validation, with a "please check" list for the teacher.
- Generated content preview, editing and approval.
- Print, choosing parts: handouts, exit tickets, teacher key.
- Download, choosing format: PDF, MP3 or both. Available to teachers and students. (Prototype: PDF only.)
- Publish a topic to a class (teacher only).
- Student screen: published topics, all three versions, audio player, print and download, exit tickets.
- Teacher results view: exit-ticket answers per topic, by student username.
- English, Tamil and Hindi.

### P1 — High value

- Teacher creates, edits and deletes student accounts, and resets passwords (the class roster).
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
- **Content** is made ahead of time with Claude Code and this skill (`references/content-generation.md`), saved as `backend/data/packs/<chapter id>.<language>.json`, and served by Generate. Packs are adapted from copyright books, so they are never committed. Each must pass the app's validator, copy no run of 10 or more words from the book, and be reviewed; Tamil and Hindi packs also need a native speaker's read.
- **Photos**: the demo photos are prepared ahead of time and stored with their text and pack, matched by an image fingerprint.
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
| Which versions of a topic the student opened | |

- **Names need consent.** Each student record has a consent flag, recorded by the teacher. Without it, the name field stays empty and screens show the username. The name is shown only on teacher screens and in teacher reports.
- **The prototype uses only fictional names and accounts,** clearly labelled as demo data. Never seed real children's names.
- **Visible only to the teacher.** Student usernames and results are visible only to the teacher who owns the class. They are never sent to an AI provider, logs or analytics.
- **Students see only their own class.** A student sees only topics published to their class, and only their own answers.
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
- Access-control tests: a student sees only their own class's topics and their own answers; only teachers can publish or get the teacher key; a teacher sees only their own classes.
- Mock external AI providers.

Frontend:
- Component tests where appropriate.
- Form validation tests.
- API integration tests.
- Accessibility checks.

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
