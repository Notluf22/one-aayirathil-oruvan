# ONE | Aayirathil Oruvan (ആയിരത്തിൽ ഒരുവൻ)

Live quiz show app for the ONE grand finale (Jesus Youth Kerala). A single Node server runs the show; every screen updates live over WebSockets. Works on a local Wi-Fi router with no internet, or hosted in the cloud.

## Screens

| Route | Who | What it does |
| --- | --- | --- |
| `/` | Tech crew | Launcher and contestant join QR code |
| `/display` | Projector / LED wall (16:9) | Audience screen. Never shows an answer before it is revealed. Double-click for fullscreen; click once to enable sound. |
| `/admin` | Quizmaster / producer | Runs everything: rounds, questions, timers, lifelines, buzzer, scores, question bank, teams, settings, backup |
| `/host` | Presenter (tablet) | Question with the **answer**, host notes, AV cues, scores, plus show controls: next question, show / reveal, timer, play/pause media, lifelines, buzzer arm, correct / wrong |
| `/play` | The 12 finalists only (phones) | Log in with the team's own PIN (max 2 phones per team), request lifelines when on the hot seat, buzzer |
| `/cues` | Crew | Printable cue sheet of every question with answers and notes, plus sound test buttons |

Default logins (change them in Admin → Settings):
- Admin password: `one2026`
- Host PIN: `2026` (the admin password also works on /host and /cues)
- Team phone PINs: Team 1 = `1001`, Team 2 = `1002` … Team 6 = `1006` (change in Admin → Teams)

The audience on the floor does **not** use the website. Only admin, host and the 12 finalists do.

## Show format

### Floor rounds (whole audience, no phones needed)
1. **Bomb in the Question**: 6 questions (plus a mock question), about 800 → 200–400 people. When the question is shown, the 30-second bomb timer starts **automatically**. People walk to the spot for their option, and at zero the bomb goes off and the answer is **revealed automatically**. Everyone on a wrong spot is out. No counting is entered in the app.
2. **Tie-Breaker**: 2 questions to bring it down to about 25 people. Options appear first, then the question, then the same 30-second timer and auto-reveal.
3. **Final Tie-Breaker (paper)**: show the prompt ("write the formation courses in order") with a timer. Admin types the first 12 correct names in order, shows them on screen, then clicks **Pair into teams**, which makes 6 teams (1+2, 3+4, …).

### Onstage rounds (6 teams of 2)
4. **Lifeline Round**: 12 questions, 2 per team. The hot seat rotates automatically as you press Next (Team 1 → 6, twice). Each team has two lifelines, used once each:
   - **Audience Poll**: a 30-second show of hands that the contestant looks at directly. Admin can optionally type percentages to show a bar chart.
   - **Meet a Friend**: a 1:30 countdown while the contestant goes into the audience.
   - The hot seat phone can request a lifeline (admin approves), or admin starts it directly.
   - There is no question timer in onstage rounds.
5. **Buzzer Round**: 4 questions (+2 bonus questions in the bank), answered aloud. Admin or host arms the buzzer and the phones buzz in. The fastest team is shown with millisecond gaps to the others. A wrong answer locks that team out and passes the question to the next team in the queue.
6. **Grand Finale**: podium with the top 3 teams and the rest of the ranking.

### Scoring
| | Correct | Wrong |
| --- | --- | --- |
| Lifeline Round (hot seat) | +10 | 0 |
| Buzzer Round | +10 | −5 |

Lifelines don't cost points. The winner is the team with the highest total after the buzzer round. **If teams are tied for first**, play a sudden-death buzzer question from the Reserve bank: push it from Admin → Questions, or move it into the buzzer bank. The first correct answer wins. All points are editable in Settings.

All timers, points and the number of qualifiers can be changed in **Admin → Settings**.

## Running a round (admin)

Click the round name in the top bar, then:

| Key | Action |
| --- | --- |
| `N` | Push next question (shows a "Question N" slate) |
| `Enter` | Next step: slate → (options only, tie-breaker) → question → reveal answer |
| `Space` | Start / pause the timer. In the buzzer round with the buzzer locked, this arms the buzzer instead. |
| `C` / `W` | Correct / wrong for the hot seat or buzzing team (scores automatically) |
| `P` | Pass to next buzzer in queue |
| `Esc` | Close overlay |

**Undo** on the scoreboard reverts the last score change. Lifeline badges on the scoreboard toggle between used and available if someone clicks by mistake.

## Stage extras

- **Logo animation**: the **▶ Logo animation** button in the admin top bar plays it full-screen on /display (the file is `client/public/logo-animation.mp4`). It closes itself when the video ends.
- **Stage clips**: in Admin → Live Control → *Stage clips*, upload any other video, audio or image (stings, sponsor slides) and play it on screen. The host tablet can play and stop clips too.
- **Team's answer**: in the lifeline round, tap A–D to show the team's choice as a gold **LOCKED** card, including during the Audience Poll. Then **Reveal**: the correct card flashes green, and a wrong pick turns red and shakes.
- **Scores** are hidden on the stage. Use **Show scores on screen** for a full-screen scoreboard.
- **Message the host**: the control room can type or pick quick messages that pop up on /host, with a "seen" receipt.
- **Timer**: the floor timer only starts when admin or host presses Start (or Space). The answer is still revealed automatically at zero.
- **Option images**: each option can have a picture (e.g. four logos). Upload it in the question editor, or use the `A_image`–`D_image` sheet columns.

## Questions

### Google Sheet sync (recommended)
**From your show sheet as it is:** share it as *Anyone with the link → Viewer*, then go to Admin → Questions → **Sync from show sheet**. The app reads these tabs:

| Tab | Goes to |
| --- | --- |
| Round 1 | Bomb in the Question (first question = Mock) |
| Tiebraker1, Tiebraker2 | Tie-Breaker |
| Round 2 | Lifeline Round (the Team 1–6 columns set the hot seat) |
| Buzzer | Buzzer Round (question, then the answer on the next line) |
| Questions | Reserve |

Options are read from `A) …` / `A. …` lines in the question cell, and Malayalam cells are skipped. **The sheet doesn't mark correct answers**, so the app keeps any answer it already has for a matching question. For new questions, add a last line `Answer: B` in the cell, or set it in the app. Questions without an answer are flagged **NO ANSWER** in red. The paper question is managed in the app.

**Or use the app's own column format:**
1. In the Google Sheet, add a tab named **`App`**. In row 1, put the column names listed below (or paste in `questions-for-google-sheet.csv`, which already has every current question in the right format).
2. Share the sheet: *Anyone with the link → Viewer*.
3. Admin → Questions → **Sync from Google Sheet**. The server laptop needs internet only for the sync, because questions are saved locally afterwards.
4. Media: put a link in `media_url` (a Google Drive share link works) and `image` / `audio` / `video` in `media_type`. For big videos, **upload the file in the question editor instead**, so it plays from the laptop with no internet.

### In the app
Admin → **Questions** tab:
- Screens are English-only by default. Malayalam text can be switched on in Settings.
- Add or edit questions with English and Malayalam text, options, the correct answer, host notes, AV cue notes, a per-question timer, and an image, audio or video file.
- **Excel import/export**: download the blank template, fill one row per question, then use *Import & replace all* or *Import & add*.
  Columns: `bank, order, label, question, question_ml, A, B, C, D, A_ml, B_ml, C_ml, D_ml, answer, answer_text, host_notes, cue_notes, timer_sec, media_url, media_type`.
  `bank` must be one of `bomb`, `tiebreak`, `paper`, `lifeline`, `buzzer`, `reserve`. Leave A–D empty for open-ended questions.
- The app ships with the 73 questions from the show sheet: 7 bomb, 2 tie-breaker, 1 paper, 12 lifeline, 6 buzzer and 46 reserve.

## Quick start (venue laptop, local Wi-Fi)

```bash
npm install
npm run build
npm start            # http://localhost:3000
```

1. Connect the laptop and the contestant phones to the same Wi-Fi router.
2. Open `/display` on the projector (fullscreen, click once for sound).
3. Open `/admin` on the operator laptop and `/host` on the presenter's tablet.
4. The finalists scan the QR code (shown on `/` and in Admin → Settings), pick their team and enter their team PIN.
5. **Before doors open:** Admin → Settings → **Export JSON** backup to a USB stick.

State is saved to `data/show-state.json` automatically, so a restart or crash resumes where you left off.

## Cloud (Render)

`render.yaml` deploys the Docker image on Render's free tier (one instance only, because the buzzer timing lives in one process). Free-tier disk resets when the service sleeps or redeploys, so **export a JSON backup** after editing questions. Set `PUBLIC_URL` if the QR code shows the wrong address.

| Env var | Default | |
| --- | --- | --- |
| `PORT` | `3000` | |
| `DATA_DIR` | `./data` | where state and uploaded media are stored |
| `ADMIN_PASSWORD`, `HOST_PIN` | `one2026`, `2026` | first-boot defaults only |
| `PUBLIC_URL` | auto | base URL for the join QR code |

## Development

```bash
npm run dev     # server on :3000 + Vite on :5173 (proxied)
npm test        # engine tests
npm run build   # client build + typecheck
```

Stack: Node 22, Express, Socket.IO, React 18, Vite, Tailwind, TypeScript. Fonts (Cinzel, Inter, Noto Sans Malayalam, JetBrains Mono) are bundled, so it works offline. Sound effects are synthesised in the browser, so no audio files are needed.
