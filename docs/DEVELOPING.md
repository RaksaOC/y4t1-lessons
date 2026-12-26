# How Spacebar is built

The long version, for people who work on the code. What Spacebar is, is in the [README](../README.md).

Self-hosted. The landing page is at https://spacebar.chanraksa.com and the app at https://app.spacebar.chanraksa.com: one server for both, `src/proxy.ts` tells them apart by `SITE_URL` and `APP_URL`.

People can start as a guest (5 notes, 5 files, `public/shared/core/guest.js`), and sign in with Google or an email and password (`/login`, `src/server/auth/accounts.ts`, `src/server/auth/mail.ts`).

It used to be called Study Hub at studyhub.chanraksa.com. That address still answers: `next.config.ts` sends its links on, and `public/shared/core/carry.js` moves what a browser had saved there to the new one. Names that only code sees (`hub-…` keys, the `study-hub` container and audio folder) stayed the same, so nothing saved is lost.

Titles, descriptions, share tags and the sitemap all come from `scripts/seo.mjs`: edit it, then run `node scripts/seo.mjs`.

The site itself is still plain HTML, JS and CSS. It all lives in `public/` and is served as-is. A small Next.js (TypeScript) server around it (`src/`) holds the Gemini key for Ask first, so it never reaches the browser.

## How the code is laid out

```
public/                  what the browser gets, served as it is
  *.html                 one file per page. These stay at the top: their place is their address
  features/<name>/       everything one feature needs: its scripts and its styles
    notes/app/           the notes page, in parts (app.js says how they fit together)
    notes/editor/        the tools inside the editor: lists, tables, pictures, formulas, code
    lessons/frame/       what runs inside a lesson's own sandboxed frame
  shared/                used by more than one feature
    core/                accounts, sync, files, offline
    ui/                  things to see and use everywhere: states, themes, logo, player
    styles/              colours, buttons, states
  viewers/ lab3d/ battle3d/   built from src/bundles, don't edit
  assets/                pictures
src/
  app/api/<name>/        one route per address: checks who is asking and what, then hands over to src/server
  server/<area>/         the work itself: core, auth, notes, lessons, files, battle, phone, ai, admin, agents
  bundles/               sources of what is built into public/ (npm run viewers, lab3d, battle3d)
  proxy.ts               the landing page and the app are one server
scripts/                 run by hand or before a build
```

Which may use which:

- `features` use `shared`, not the other way round. What two features need goes to `shared`. (The account menu in `sync.js` opens Settings and Wrapped, and loads them only then.)
- `src/app` uses `src/server`, never the other way round. In `src/server`, `core` is what the other areas stand on; only `guard.ts` there looks further, at who is signed in and their credits.
- Addresses in code are whole: `/features/notes/find.js`, `@/server/notes/notes`.

Loading, empty and error: use `HubStates` (`shared/ui/states.js`), don't make new ones. `HubStates.load(box, { wait, get, show, none })` does all three, with "Try again".

A new page: `public/<name>.html`, a folder in `features`, and a line in `PAGES` in `next.config.ts`.

| Path | What it is |
|---|---|
| `src/app/api/ask/route.ts` | Ask first. It streams Gemini's short answer back. Only text and WAV audio are passed on. |
| `src/app/api/health/route.ts` | Tells `features/lessons/frame/tts.js` whether the server can answer Ask first. When it can, the page uses the server and not a browser key. |
| `src/server/core/guard.ts` | Only the site's own pages can call the API (`ALLOWED_ORIGINS`, or the same host). Each visitor may Ask 12 times a minute. |
| `.env.local` | The Gemini key. Git ignores this file. Copy `.env.example` to start one. |
| `tools/tts/` | Recorded voices with Kokoro for the old lesson pages. Not used now: Listen has one voice, the device's. |
| `src/server/lessons/lesson.ts`, `src/server/lessons/lesson-guide.ts`, `src/app/api/lessons`, `src/app/api/lesson-make` | Lessons on the server: saving, versions and pictures; what agents and the AI are told about making one. |
| `src/server/ai/credits.ts` | AI credits: what each person has used and has left. |
| `src/server/core/settings.ts` | The limits an admin changes in the admin panel (Limits): AI credits, what AI costs, file sizes. |
| `src/server/ai/models.ts` | Which AI models are used. |

The files inside `public/`:

Pages open without `.html`: `/notes` is `notes.html`, and `index.html` is `/lessons`. Old links go on to the new address. A new page needs a line in `PAGES` in `next.config.ts`.

| File | What it is |
|---|---|
| `landing.html`, `features/landing/landing.js`, `features/landing/landing.css` | The landing page. |
| `features/landing/battle-demo.html`, `src/bundles/battle3d/demo.js` | The real battle against made-up players, without the server. The film on the landing page (`assets/landing/battle.mp4`) was recorded from it. |
| `features/projects/welcome.js`, `welcome.css` | The welcome a new user sees once. |
| `src/server/notes/first-project.ts`, `src/server/notes/first/` | The project every new account starts with: notes, canvases, slides and a lesson. |
| `projects.html`, `features/projects/projects.js`, `projects.css`, `orbit.js`, `orbit.css`, `planets.js` | Home, the first page of the app, on one page that scrolls. On top: the mascot in 3D with the projects around it as planets (nearer is edited later, bigger holds more), a search bar (type anywhere: it finds by words, project, kind or time, like "slides thesis" or "yesterday"), a round button for AI mode (Enter asks), a key for each kind of note, and Class battle and Lessons. A planet that is clicked opens: what is inside it goes round instead, with the way back, its planet and its name above the mascot (`way`); left and right arrows turn to the next one, Esc goes back out. The sky is one screen; scrolling snaps to the next, with the mascot small under the search bar: there is what was edited last, and every project as a folder to sort and move (`#all`, or `#f=<id>` for one folder). A project is a top-level folder marked `p`; what is in none belongs to the first one. Projects can sit in folders of their own (`hub-project-folders`). |
| `notes.html`, `features/notes/app/` | The app: notes, canvases and slides. |
| `shared/ui/states.js`, `shared/styles/states.css` | What every page shows while it loads, when there is nothing, and when it failed. |
| `shared/ui/tips.js` | Tooltips on every page. A button that is only an icon needs a `title`, `data-tip` or `aria-label`, and gets one by itself. |
| `shared/styles/keys.css` | Makes every button a key: the cap, the edge under it and the press. |
| `shared/ui/helmet.js` | The mascot: the logo's helmet in 3D (WebGL), for the landing page and the home page. |
| `shared/styles/brand.css`, `shared/ui/brand.js` | The logo, and what it does when you point at it. |
| `index.html`, `features/lessons/lessons.js` | The lessons page: a card for each of your lessons, by folder. |
| `features/lessons/lesson-format.js` | What a lesson is: the kinds of block, how each is drawn, and the check every save goes through (the server uses the same file). |
| `lesson-frame.html`, `features/lessons/frame/lesson-boot.js`, `features/lessons/frame/lesson-page.js`, `features/lessons/frame/lesson-kit.js`, `features/lessons/frame/lesson.css`, `features/lessons/frame/lesson-frame.css` | A lesson runs here, in a sandboxed frame without an origin, because it can hold anyone's code. `features/lessons/frame/lesson-kit.js` has the helpers for demos. |
| `features/lessons/lesson-host.js` | The page's side of that frame: the only things a lesson can ask for. |
| `shared/core/file-store.js` | Files (PDFs, pictures, recordings): kept in the account (`src/app/api/my-files`, on the disk in `DATA_DIR/files`), with a copy in this browser. How big they can be is set in the admin panel, under Limits. A lesson links to one with `href="file:<id>"`, and whoever may read the lesson can download it. |
| `features/lessons/lesson-store.js` | Lessons on this device (IndexedDB), synced with `src/app/api/lessons`; files to export and import. |
| `features/lessons/lesson-studio.js`, `features/lessons/lesson-edit.js`, `features/lessons/lesson-import.js`, `features/lessons/lesson-make.js` | Lessons in Studio: open, the block editor, from a web page, from a PDF with AI. |
| `shared/styles/themes.css`, `shared/ui/themes.js` | The 14 extra themes, each with light and dark. They are chosen in Settings; only the admin panel keeps a picker of its own. |
| `features/settings/settings.js`, `features/settings/settings.css` | Settings, a dialog opened from the account menu (or the gear beside Sign in): account, appearance, AI usage, activity, notes, shortcuts, agents, data. It changes the same saved values the tools use. |
| `shared/core/backup.js` | All notes and lessons in one file, and back again. Used by Settings, from any page. |
| `features/lessons/frame/export.js` | Makes a lesson's A4 PDF, or a zip with one PNG per page, in the current theme, and copies its text. In Studio it's under Download in the ... menu; on a shared lesson it has its own button. The file is made in a second, hidden copy of the lesson that `features/lessons/lesson-host.js` opens (`print`). |
| `features/lessons/frame/tts.js` | Listen in a lesson: reads it aloud with the device's voice, from where you are, and highlights the word being spoken. |
| `features/lessons/lesson-bar.js` | The tools on top of an open lesson in Studio. What doesn't fit goes to the ... menu. |
| `features/lessons/frame/lesson-ask.js`, `features/lessons/frame/lesson-ai.js` | The one-click questions about a lesson, and the assistant on a shared lesson. In Studio the app's own assistant answers (`lessonRun` in `features/notes/app/`). |
| `features/lessons/frame/annotate.js` | Annotate in a lesson. In Studio the tools are in the top bar (`features/lessons/lesson-bar.js`), on a shared lesson in the contents panel; `features/lessons/frame/ann-tools.js` lists the tools, colours and icons for both. Selecting text shows a small bar to highlight it in 6 colours, underline or strike it through, add a note, or copy it. Click a highlight to change its colour or style, write its note, or remove it. The toolbar on the right adds a highlighter, pen, marker, line, arrow, rectangle, ellipse, text labels, sticky notes, an eraser, colours and sizes, undo/redo and hide/show. A selection that cuts a word in half takes the whole word, and inline formulas inside a highlight are coloured too. **My notes** lists every highlight and note on the page, with search, colour filters, Go to, Copy as Markdown, Export/Import (JSON) and Clear page. Everything is saved in the browser only (`localStorage`, `hub-ann-<page>`). Highlights are found again by their words and the text around them; drawings, labels and sticky notes are pinned to the paragraph they were made on. Keys while the toolbar is open: V, H, P, M, L, A, R, O, T, N, E, Ctrl/Cmd+Z, Shift+Ctrl/Cmd+Z, Esc. |
| `features/lessons/frame/search.js` | Search in a lesson: a button beside "All subjects" (or Space, or /) opens a Spotlight-style overlay that searches every heading, paragraph, list item, table cell and caption on the page, jumps to the match and highlights it. Recent searches are kept per page (`hub-search:<page>`). It also adds the tools' keyboard shortcuts (B all subjects, C contents, T theme, D light/dark, S download, F full screen, L listen, V voice, A annotate, N my notes), shown only in each tool's tooltip, and records which chapters you read (`hub-seen`) for the flashcards. |
| `features/quiz/random-quiz.js` | The round random-quiz button on the lessons page: questions drawn from the quizzes in your own lessons, more from the chapters you read lately. |
| `features/quiz/quiz-mcq.js` | Turns any quiz bank question into multiple choice. The random quiz uses it in the browser; Class battle uses it on the server, for the questions that are short and need no calculation. |
| `battle.html`, `features/battle/battle.js`, `features/battle/battle-sound.js`, `features/battle/battle-guitar.bin`, `features/battle/battle.css`, `features/battle/battle-cards.css`, `battle3d/` | Class battle, a space cowboy shootout with a look of its own: pick lessons and chapters from any project, share the code or QR code, and answer the same questions live, one against one (duel) or up to 40 people (`SEATS` in `src/server/battle/battle.ts`), who play either Last Hand, a card game and the one recommended for three or more, or a standoff in a circle (`multi`). It opens from the projects page, from a lesson's "…" menu (`/battle?lesson=<id>`) and from the Lessons page. In a duel and a standoff, health works like in GeoGuessr: everyone starts with 6,000, a right answer is worth 1,000 to 2,000 by how fast it was, and each question costs you what you scored less than the best, times a number that grows after the third question. When nobody is right, nobody is hurt. Without health you are out and only watch; the last one standing wins. A duel goes on until then, however many questions it takes (only if nobody answers three in a row does it stop), and shows both scores, the difference and the damage before the health drops; a standoff can also end with its last question, and then the most health wins. How each game is played is told in pictures (`GUIDE` in `battle.js`), and Last Hand says at the table what a right and a wrong answer do. The server says what each question came to (`round`: shot, even or miss) and how each player stands (`state`: in, out or watch); the page only shows it. Last Hand (`src/server/battle/cards.ts`) is blackjack without a dealer, at tables of up to 6 that merge as people go out. A round is two cards and three questions: right, you see your next card and take or leave it (two to choose from if you were fast); wrong, you get a card you cannot refuse; right while over 21, you throw one back. Then all hands are shown, and whoever is closest to 21 shoots everyone over 21, or the lowest hand. Exactly 21 also picks one more person. A target who answers a question they missed dodges; a hit costs the hat, then the helmet, then the game. Every round leaves less time, and the last two draw on one question. Nobody is sent another player's cards before they are shown. The server runs the game in memory (`src/server/battle/battle.ts`, `src/server/battle/cards.ts`, `src/app/api/battle`), so a restart ends any game being played. The 3D is built from `battle3d/` in the main folder with `npm run battle3d`: `film.js` (the duel and the drawing), `ring.js` (three or more in a circle), `cards.js` (Last Hand, built on its own) and its room `saloon.js`, `poses.js`, `man.js` and `set.js` (the town and its two skies, `LOOKS`: an eclipse for a duel, a big moon for three or more; `features/battle/battle.css` has the matching colours); never edit the built files. The figure, `man.bin`, comes from `python battle3d/sculpt.py`; its head and hands are from Blender Studio's [Human Base Meshes](https://www.blender.org/download/demo-files/) (CC0), taken out by `human.py`. The guitar notes are from the University of Iowa Musical Instrument Samples, by way of [tonejs-instruments](https://github.com/nbrosowsky/tonejs-instruments), trimmed, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). |
| `features/ask/ask-all.js` | The AI answer under a search bar, from your notes and lessons. It finds the passages that fit in the browser, sends only those to `src/app/api/ask-all`, and links the answer to its sources. |
| `features/notes/find.js` | Search in Studio's list menu: the open project's folders, notes and files, and Enter for an AI answer from them. |
| `features/quiz/quiz.js`, `features/quiz/quiz.css` | The quiz and exam engine: question types, the drag-and-drop circuit builder, marking and saved progress. |
| `logo.svg`, `favicon.svg`, `favicon.ico`, `favicon-32.png`, `apple-touch-icon.png`, `icon-*.png`, `site.webmanifest` | Site icons and the install manifest. |
| `robots.txt`, `sitemap.xml`, `assets/og/` | For search engines and link previews. Each page's description, canonical link and share image are in its `<head>`. |
| `assets/` | Pictures of the site itself. |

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
