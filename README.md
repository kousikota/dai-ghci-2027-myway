# MyWay

**Learn your way, grow your way.** A GHCI hackathon project by team BeyondBarriers.

MyWay turns one textbook page, blackboard photo or preset chapter into three learning pathways for
Grade 3-6 classrooms in India (Samacheer Kalvi and NCERT; English, Tamil and Hindi):

- **Curiosity Booster:** deeper ideas and stretch questions.
- **Scaffolded Learning:** small steps with local, everyday examples.
- **Accessible Learning:** easier reading, syllable guides and audio support.

Printed handouts look identical except for a small corner symbol, so no child is singled out.
Teachers review everything before it is printed or published to students. MyWay is built on free
and open-source models.

Status: early development. See [the implementation plan](docs/implementation-plan.md).

## Install and run

Two commands once the tools are installed: `npm run setup`, then `npm run dev`. The steps below
spell out everything, for Windows, macOS and Linux.

### Step 1: Install the two tools MyWay needs

| Tool | Version | Where to get it |
|---|---|---|
| Python | 3.12 exactly (3.13 will not work) | https://www.python.org/downloads/ |
| Node.js (npm comes with it) | 20.19 or later | https://nodejs.org/ |

You also need Git to download the code (https://git-scm.com/downloads), or use "Download ZIP" on
the repository's GitHub page.

Check that they are installed. Open a terminal (on Windows: PowerShell) and run:

```bash
node --version         # v20.19 or later
npm --version
py -0                  # Windows: the list must include 3.12
python3.12 --version   # macOS and Linux
```

### Step 2: Get the code

```bash
git clone https://github.com/kousikota/dai-ghci-2027-myway.git
cd dai-ghci-2027-myway
```

Every command from here on is run in this folder.

### Step 3: Set up (about 3 minutes, needs the internet)

```bash
npm run setup
```

This one command:

1. creates a private Python environment in `backend/.venv` and installs the backend packages,
2. installs the frontend packages, and
3. creates the database and the [demo accounts](#demo-accounts), and prints them.

It is safe to run again. Nothing is installed outside this folder.

### Step 4: Start the app

```bash
npm run dev
```

Wait for the line `Uvicorn running on http://127.0.0.1:8000`, then open **http://localhost:5173**
in a browser (we tested in Chrome). Keep the terminal open while you use the app; press Ctrl+C in
it to stop. Once set up, the app runs without the internet.

### Step 5: Try it as a teacher

1. On the sign-in page, choose the teacher sign-in and use `teacher@myway.demo` with the password
   `teach-demo-2027`.
2. Under "Make a new lesson", choose:
   - Board: **Samacheer Kalvi**
   - Class: **4**
   - Subject: **Mathematics**
   - Chapter: **Sharing equally: division (ready)**
   - Language: **English** (Tamil and Hindi are ready too)
3. Make the lesson. It opens with three versions of the same lesson (Curiosity Booster, Scaffolded
   Learning and Accessible Learning), each with a summary, a worksheet with a drawing and an audio
   track, plus the exit tickets and the teacher key.
4. Print, or save as a PDF, any of the handouts. The three look alike; only the small shape in the
   corner differs.
5. Under "Share with your classes", tick **4A** and publish.

Chapters marked **(ready)** have a real lesson. The four in this repository, each in English,
Tamil and Hindi, are:

| Class | Subject | Chapter |
|---|---|---|
| 3 | Social Science | The four directions |
| 4 | Mathematics | Sharing equally: division |
| 5 | English | Comparing with adjectives |
| 6 | Science | Changes around us |

### Step 6: Try it as a student

1. Sign out (the round button at the top right), or open a private browser window.
2. Choose the student sign-in and use `4A7` with the password `mango42`.
3. Open the lesson under "My trail". Answer "Before you start", pick any of the three versions,
   listen or read, then answer "When you finish".
4. Sign in as the teacher again and open the lesson: "Exit ticket results" shows the answers.

### If something goes wrong

| What you see | What to do |
|---|---|
| `Could not run py` or `python3.12` during setup | Python 3.12 is not installed, or not on the PATH. Install it (Step 1) and run `npm run setup` again. |
| `backend/.venv is missing` or `Frontend packages are missing` | Run `npm run setup` first. |
| The footer says "Cannot reach the MyWay server" | The API is not running. Stop with Ctrl+C and run `npm run dev` again. |
| Port 8000 or 5173 is already in use | Close the other program using it (often an earlier `npm run dev`), then start again. |
| A demo password no longer works | `npm run seed:reset` puts the demo accounts back (it also removes students you added). |
| "Listen" does not play a Tamil or Hindi lesson | Your computer has no voice for that language. See [Tamil and Hindi audio](#tamil-and-hindi-audio). |

To run the two halves separately (for example to restart only one), use `npm run dev:backend` and
`npm run dev:frontend` in two terminals. The API's own documentation is at
http://localhost:8000/docs.

## What is in this repository, and what is not

MyWay runs no AI model while you use it. Lesson content is prepared ahead of time and served by
the app, so it works offline and on an ordinary laptop.

| Chapters | Works after setup? | Lesson content |
|---|---|---|
| 4 Samacheer Kalvi sample chapters, marked (ready) | Yes | **Real lessons** in English, Tamil and Hindi, written by the team and included here |
| The other 44 Samacheer Kalvi sample chapters | Yes | Placeholder |
| NCERT, 150 chapters for classes 3 to 6 | After the [textbook download](#ncert-chapters-optional) | Placeholder |
| The NCERT lessons shown in our demo video | Not included (see below) | Real lessons, kept on the team's machines |

### Tamil and Hindi audio

The Tamil and Hindi lessons themselves (worksheets, summaries, exit tickets) need nothing
installed: they show in any browser. Only the "Listen" button depends on your computer.

MyWay reads audio aloud with a voice installed on your computer. It does not use online voices,
so no lesson text is sent to a cloud service. Every computer has an English voice. Most do not
have a Tamil or Hindi one until you add it, and until then "Listen" cannot play those lessons.
Adding a voice is free and takes a few minutes:

| System | Where to add the voice |
|---|---|
| Windows 11 | Settings > Time & language > Speech > Manage voices > Add voices. Choose Tamil (India) and Hindi (India). |
| Windows 10 | Settings > Time & Language > Speech > Manage voices > Add voices. |
| macOS | System Settings > Accessibility > Spoken Content > System voice > Manage Voices. Tick a Tamil and a Hindi voice. |

Then close the browser completely and open it again (in Chrome, type `chrome://restart` in the
address bar), because a browser only sees new voices when it starts. We tested with the Windows
voices in Chrome; macOS and Linux are untested.

The Tamil and Hindi lessons have not yet been read by a teacher who speaks the language, and each
one says so in its teacher notes. The class 5 lesson teaches English, so its Tamil and Hindi
versions explain in that language and keep the English words being taught (tall, taller, tallest)
in English.

A **placeholder** lesson is built from fixed templates and says so on the page. It shows the whole
journey (three versions, print, share with a class, student view, exit tickets, results) but is not
teaching content. A photo you upload also gets placeholder text, because no model reads it.

### Copyright: why the NCERT content is not here

NCERT's textbooks are copyright. Each book says that all rights are reserved and that no part may
be reproduced, stored in a retrieval system or transmitted without the publisher's prior
permission. This project does not have that permission, so this public repository does not contain:

- **NCERT textbook PDFs or their text.** The app lists only each chapter's title and a link to
  NCERT's own website.
- **The lessons we prepared from NCERT chapters**, including the Tamil and Hindi ones in the demo
  video. They are adapted from the textbooks, so we treat them the same way.
- **The photos of textbook pages** used in the demo video.

These stay on the team's own machines, in `backend/data/`, which Git ignores. If you want NCERT
chapters in your copy, the command in the next section downloads them to your computer straight
from NCERT; nothing comes from us.

What **is** here is ours to share: the code, and the Samacheer Kalvi sample chapters. Those 48
chapters are short texts the team wrote itself on topics typical for each class. They are
placeholders, not the Tamil Nadu textbooks, and the four real lessons (in all three languages) are
written from them.

Before any use of MyWay with real textbooks in schools, permission is needed from the publishers
(NCERT's Publication Division, and the Tamil Nadu state textbook publisher for Samacheer Kalvi).

## NCERT chapters (optional)

You do not need this to try MyWay. It makes the NCERT chapters openable; their lessons will be
placeholders.

| Command | What it downloads | Size | Time |
|---|---|---|---|
| `npm run textbooks -- --class 4` | Class 4 only: 36 chapters | about 160 MB | about 40 minutes |
| `npm run textbooks` | Classes 3 to 6: 150 chapters | about 790 MB | about 3 hours |

- We timed the class 4 download once: 37 minutes, with 30 dropped connections that the command
  retried by itself. The time for all classes is worked out from that speed. NCERT's server is
  slow, so yours may differ.
- The command retries by itself. If it stops, run it again: it carries on from where it stopped.
- Use `--class 3`, `--class 5` or `--class 6` for another class, or repeat `--class` for several
  (`npm run textbooks -- --class 4 --class 5`).
- The files go to `backend/data/textbooks` on your computer. Please do not share them onward.

## Settings (optional)

The defaults work. To change them, copy `backend/.env.example` to `backend/.env` and edit it.

## Demo accounts

Fictional demo data only. These passwords are public on purpose. A teacher can add more students under "Manage students" (the last icon on the left), and anyone signed in can change their own password from the account menu (the round button at the top right). If you change a demo password, `npm run seed:reset` puts the ones below back (it also removes added students).

| Who | Sign in with | Password |
|---|---|---|
| Teacher (classes 3A, 4A, 4B, 5A and 6B) | `teacher@myway.demo` | `teach-demo-2027` |
| Student, class 3A | `3A5` | `lotus63` |
| Student, class 3A | `3A12` | `panda29` |
| Student, class 4A | `4A7` | `mango42` |
| Student, class 4A (has a name, with recorded consent) | `4A24` | `kite17` |
| Student, class 4B | `4B3` | `pearl84` |
| Student, class 4B | `4B15` | `comet26` |
| Student, class 5A | `5A9` | `maple47` |
| Student, class 5A | `5A21` | `robin35` |
| Student, class 6B | `6B3` | `river58` |
| Student, class 6B | `6B17` | `tiger31` |

## Check

```bash
npm run lint
npm test
```

## Repository layout

| Path | What it is |
|---|---|
| `backend/` | FastAPI API (Python) |
| `frontend/` | React and TypeScript app |
| `backend/app/library/` | The chapter lists, and the sample lessons the team wrote (`sample_packs/`) |
| `backend/data/` | Created on your computer and never committed: the database, uploads, downloaded textbooks |
| `docs/` | Implementation plan |
| `.claude/skills/myway/` | Product rules, content standard and a prototype worksheet builder |
