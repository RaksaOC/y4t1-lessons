# Spacebar: source

Self-hosted. The landing page is at https://spacebar.chanraksa.com and the app at https://app.spacebar.chanraksa.com: one server for both, `proxy.ts` tells them apart by `SITE_URL` and `APP_URL`.

People can start as a guest (5 notes, 5 files, `public/guest.js`), and sign in with Google or an email and password (`/login`, `lib/accounts.ts`, `lib/mail.ts`).

It used to be called Study Hub at studyhub.chanraksa.com. That address still answers: `next.config.ts` sends its links on, and `public/carry.*` moves what a browser had saved there to the new one. Names that only code sees (`hub-…` keys, the `study-hub` container and audio folder) stayed the same, so nothing saved is lost.

Titles, descriptions, share tags and the sitemap all come from `scripts/seo.mjs`: edit it, then run `node scripts/seo.mjs`.

The site itself is still plain HTML, JS and CSS. It all lives in `public/` and is served as-is. A small Next.js (TypeScript) server around it holds the Gemini key for Ask first, so it never reaches the browser. The read-aloud voices are recorded ahead of time and played from object storage.

| Path | What it is |
|---|---|
| `public/` | The whole study site (every file in the table below). |
| `app/api/ask/route.ts` | Ask first. It streams Gemini's short answer back. Only text and WAV audio are passed on. |
| `app/api/health/route.ts` | Tells `tts.js` whether the server can answer Ask first. When it can, the page uses the server and not a browser key. |
| `lib/guard.ts` | Only the site's own pages can call the API (`ALLOWED_ORIGINS`, or the same host). Each visitor may Ask 12 times a minute. |
| `.env.local` | The Gemini key. Git ignores this file. Copy `.env.example` to start one. |
| `tools/tts/` | Records the read-aloud audio with Kokoro and uploads it (see *Recording the voices* below). |

The files inside `public/`:

Pages open without `.html`: `/notes` is `notes.html`, and `index.html` is `/lessons`. Old links go on to the new address. A new page needs a line in `PAGES` in `next.config.ts`.

| File | What it is |
|---|---|
| `landing.html`, `landing.js`, `landing.css` | The landing page. |
| `projects.html`, `projects.js`, `projects.css` | Home, the first page of the app: new notes, search, recent notes and all projects. A project is a top-level folder marked `p`; what is in none belongs to the first one. Projects can sit in folders of their own (`hub-project-folders`). |
| `notes.html`, `notes.js` | The app: notes, canvases and slides. |
| `keys.css` | Makes every button a key: the cap, the edge under it and the press. |
| `brand.css`, `brand.js` | The logo, and what it does when you point at it. |
| `index.html` | The lessons: where you pick a subject. |
| `quantum.html` | Quantum Computing, "From Bits to Shor" (the page from your quantum artifact). |
| `lecture.js` | The script behind `quantum.html`: simulator and demos. |
| `ir.html` | Information Retrieval, "From Substring to NDCG". Its script is inside the file. |
| `ml.html` | Machine Learning, "From Rules to Recall". Its script is inside the file. |
| `devops.html` | DevOps, "From Commit to Container". Its script is inside the file. |
| `rs.html` | Fast Track: Remote Sensing and GIS, "From Sunlight to Pixels" (Chapter 1 so far). Its script is inside the file. The home page groups subjects into Year 4 and Fast Track; the Fast Track subjects not started yet are "coming soon" cards. |
| `aero.html` | Fast Track: Intro to Aerospace Engineering, "From Fireworks to Orbit" (Lecture 1, Introduction to Spaceflight, from the updated 107-slide deck): where space begins, spaceflight history, then spacecraft types and the ISS, satellite uses, orbits, satellite classes and NewSpace, with 3 demos. Its script is inside the file. |
| `prog.html` | Fast Track: Programming for Space Science, "From Hello World to Mission Control" (Lessons 0 to 2). A short Python refresher with the class exercises solved; a chapter quiz but no exam. Its script is inside the file. |
| `reg.html` | Fast Track: Space Operation and Satellite Regulation, "Who Owns the Sky?" (the course introduction, the space-sector overview and Session 1 on the 1967 Outer Space Treaty), with an orbit demo, a "which article applies?" demo, quizzes and `exam-reg.html`. Its script is inside the file. |
| `sit.html` | Fast Track: Satellite Integration Theory, "From Mission to Machine" (Topic 1: systems engineering, spacecraft architecture, budgets and trade-offs), with life-cycle, subsystem-connection, mass-budget, power and downlink demos, quizzes and `exam-sit.html`. Its script is inside the file. |
| `themes.css`, `themes.js` | The theme picker, the 14 extra themes (each with light and dark) and the light/dark icon button. Every page loads both. |
| `export.js` | The Download and full screen buttons in the contents panel of each subject page (set `SHOW_DOWNLOAD` to false to hide Download). Download makes an A4 PDF, or a zip with one PNG per page, in the current theme. It runs in the browser, so it needs the live site or a local server, not a file opened directly. |
| `tts.js` | The Listen button on each subject page. It reads the page aloud from where you are and highlights the sentence and word being spoken. Formulas are read in words, tables row by row with their column names, figures by caption and image description; demos, quizzes and code are announced, and slide references are skipped. The voices are recorded ahead of time with [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M), one MP3 per paragraph and voice, in the public MinIO bucket `study-hub-tts` (https://files.chanraksa.com/study-hub-tts/). For each voice and page, `<voice>/<page>.json` gives every recorded paragraph's length and the time each word starts, so the word highlight follows the audio exactly. A paragraph is found by an id made from its text. A paragraph that isn't recorded, because the page changed since the last recording or a demo shows live numbers, is read by the device's own voice. A speaker icon on each heading reads from that section, and while it's playing you can click any paragraph to jump there. **Ask first**: hover the paragraph being read and press ✦ to ask a quick spoken (or typed) question. `gemini-3.5-flash-lite` answers in a few sentences using the page so far as context, the answer streams into the player and is spoken with the device's voice, and **Got it** carries on reading. Questions are kept per page in the browser and listed under the history button on the player. The voice button next to Listen picks one of 8 voices: Clara, Maya, Iris, Nina, Leo, Owen, Ethan and Theo. The names are ours; `VOICES` in `tts.js` maps each one to its Kokoro voice (American and British, 4 female and 4 male), and `tools/tts/record.py` must list the same Kokoro voices. Without the server, the menu also takes a visitor's own Gemini key for Ask first, kept in that browser only. Drag the player down or sideways to stop. |
| `annotate.js` | Annotate on each subject page (the button under Listen in the contents panel). Selecting text shows a small bar to highlight it in 6 colours, underline or strike it through, add a note, or copy it. Click a highlight to change its colour or style, write its note, or remove it. The toolbar on the right adds a highlighter, pen, marker, line, arrow, rectangle, ellipse, text labels, sticky notes, an eraser, colours and sizes, undo/redo and hide/show. A selection that cuts a word in half takes the whole word, and inline formulas inside a highlight are coloured too. **My notes** lists every highlight and note on the page, with search, colour filters, Go to, Copy as Markdown, Export/Import (JSON) and Clear page. Everything is saved in the browser only (`localStorage`, `hub-ann-<page>`). Highlights are found again by their words and the text around them; drawings, labels and sticky notes are pinned to the paragraph they were made on. Keys while the toolbar is open: V, H, P, M, L, A, R, O, T, N, E, Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, Esc. |
| `search.js` | Search on each subject page: a button beside "All subjects" (or Space, or /) opens a Spotlight-style overlay that searches every heading, paragraph, list item, table cell and caption on the page, jumps to the match and highlights it. Recent searches are kept per page (`hub-search:<page>`). It also adds the tools' keyboard shortcuts (B all subjects, C contents, T theme, D light/dark, S download, F full screen, L listen, V voice, A annotate, N my notes), shown only in each tool's tooltip, and records which chapters you read (`hub-seen`) for the flashcards. |
| `random-quiz.js` | The round random-quiz button on the home page, right of the light/dark button. Pick subjects (Year 4 and Fast Track tabs; your recently read ones are ticked) and a number of questions; they are drawn at random from the chapter quiz banks, weighted towards the chapters you've read, the more recently the more often, and run in the lessons' quiz engine (`quiz.js`, `XQ.mount`). |
| `quiz-mcq.js` | Turns any quiz bank question into multiple choice. The random quiz uses it in the browser and Class battle on the server. |
| `battle.html`, `battle.js`, `battle-sound.js`, `battle-guitar.bin`, `battle.css`, `battle3d/` | Class battle, a western duel: make a game, share the code or QR code, and the two of you answer the same questions live, one against one (`MAX_PLAYERS` in `lib/battle.ts`). The server runs it (`lib/battle.ts`, `app/api/battle`), in memory, so a restart ends any game being played. The guitar notes are from the University of Iowa Musical Instrument Samples, by way of [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), trimmed, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). |
| `ask-all.js` | Ask all my notes, on the home page and in Studio. It searches every note and lesson in the browser, sends only the passages that fit to `app/api/ask-all`, and links the answer to its sources. |
| `quiz.js`, `quiz.css` | The quiz and exam engine: question types, the drag-and-drop circuit builder, marking and saved progress. |
| `quizzes/` | The questions. `<subject>.js` holds the chapter quizzes and `<subject>-exam.js` holds the final exam. |
| `exam-*.html` | One separate final exam page per subject. |
| `logo.svg`, `favicon.svg`, `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, `icon-*.png`, `site.webmanifest` | Site icons and the install manifest. |
| `robots.txt`, `sitemap.xml`, `assets/og/` | For search engines and link previews. Each page's description, canonical link and share image are in its `<head>`. |
| `materials/` | The original course files offered for download at the end of each page (notebooks are zipped). |
| `assets/` | Figures cropped from the slides and notebooks: `assets/ml`, `assets/ir`, `assets/qc`, `assets/dv`, `assets/rs`, `assets/aero`, `assets/sr`, `assets/sit`. Publish these along with the pages. |

## Running it

Needs Node 20 or newer.

```bash
cp .env.example .env.local   # then fill in GEMINI_API_KEY (for Ask first)
npm install
npm run dev                  # http://localhost:3100, reloads on change
```

For the real server:

```bash
npm run build
PORT=3100 npm start
```

Keep it running with `pm2 start npm --name study-hub -- start` or a systemd service. Port 3000 is already used by the PhumiYerng API.

In `.env.local`, set `ALLOWED_ORIGINS` to the addresses people use, comma-separated, for example `https://spacebar.chanraksa.com,http://localhost:3100`.

Put HTTPS in front with Caddy (`spacebar.chanraksa.com { reverse_proxy localhost:3100 }`), nginx, or a Cloudflare Tunnel, and point the domain's DNS at that server. Ask first needs the microphone, and browsers only allow the microphone on `https://` or `localhost`.

`CNAME` was for GitHub Pages and is no longer used.

The site addresses in `sitemap.xml`, `robots.txt` and each page's canonical and share tags use `http://`. Switch them to `https://` once the HTTPS certificate works.

## Recording the voices

After you change a subject page, record the paragraphs that changed. Paragraphs already recorded are skipped. Until you do this, the changed ones are read by the device's voice.

You need Python 3.12, ffmpeg and Google Chrome:

```bash
uv venv -p 3.12 .venv-tts && source .venv-tts/bin/activate
uv pip install kokoro soundfile playwright \
  "en_core_web_sm @ https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"

python tools/tts/export.py          # lists every paragraph as tts.js reads it (.tts-audio/units.json)
python tools/tts/record.py          # records new paragraphs for all 8 voices (.tts-audio/<voice>/)
tools/tts/upload.sh                 # copies them to the MinIO bucket over SSH (host alias `raksa`)
```

`export.py` and `record.py` take page or voice names to do only some of them. The whole site is about 9½ hours of audio per voice, and each voice is about 120 MB. On an M2 Pro, nearly all the time goes to the model, which runs about 8 times faster than real time on the CPU or on the GPU. Fastest is one GPU process (`TTS_DEVICE=mps PYTORCH_ENABLE_MPS_FALLBACK=1`), one CPU process (`TTS_THREADS=6`) and, if there's memory to spare, a CPU helper that works backwards through the last voices (`TTS_THREADS=3 TTS_REVERSE=1`). Together that's about 15 times real time, roughly 5 hours for all 8 voices from scratch. More processes only fight over memory. MLX (`mlx-audio`) was slower here, at about 5 times.
