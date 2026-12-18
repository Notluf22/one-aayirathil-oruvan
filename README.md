# ONE | Aayirathil Oruvan (ആയിരത്തിൽ ഒരുവൻ)

Live quiz show app for the ONE grand finale (Jesus Youth Kerala). A single Node server runs the show; every screen updates live over WebSockets. Works on a local Wi-Fi router with no internet, or hosted in the cloud.

## Screens

| Route | Who | What it does |
| --- | --- | --- |
| `/` | Tech crew | Launcher and contestant join QR code |
| `/display` | Projector / LED wall (16:9) | Audience screen. Never shows an answer before it is revealed. Double-click for fullscreen; click once to enable sound. |
| `/admin` | Quizmaster / producer | Runs everything: rounds, questions, timers, lifelines, buzzer, scores, question bank, teams, settings, backup |
| `/host` | Presenter (tablet) | Read-only teleprompter: question, **answer**, host notes, AV cues, timer, hot seat, buzz winner, scores, next question |
| `/play` | Onstage contestants (phones) | Join a team (max 2 phones per team), request lifelines when on the hot seat, buzzer |
| `/cues` | Crew | Printable cue sheet of every question with answers and notes, plus sound test buttons |

Default logins (change them in Admin → Settings):
- Admin password: `one2026`
- Host PIN: `2026` (the admin password also works on /host and /cues)
- Room PIN for contestant phones: `1000`

## Show format

### Floor rounds (whole audience, no phones needed)
1. **Bomb in the Question**: 6 questions (plus a mock question). Show the question and options, start the bomb timer, and people walk to the spot for their option. Reveal the answer, and everyone on a wrong spot is out.
2. **Tie-Breaker**: 2 questions. Options appear first, then the question, then the same reveal.
3. **Final Tie-Breaker (paper)**: show the prompt ("write the formation courses in order") with a timer. Admin types the first 12 correct names in order, shows them on screen, then clicks **Pair into teams**, which makes 6 teams (1+2, 3+4, …).

### Onstage rounds (6 teams of 2)
4. **Lifeline Round**: 12 questions, 2 per team. The hot seat rotates automatically as you press Next (Team 1 → 6, twice). Each team has two lifelines, used once each:
   - **Audience Poll**: a 30-second show of hands. Admin can type the hand-count percentages to show a bar chart.
   - **Meet a Friend**: a 1:30 countdown while the contestant goes into the audience.
   - The hot seat phone can request a lifeline (admin approves), or admin starts it directly.
   - Scoring: +10 for a right answer, 0 for a wrong one.
5. **Buzzer Round**: 4 questions (+2 bonus questions in the bank), answered aloud with no options. Admin arms the buzzer and the phones buzz in. The fastest team is shown with millisecond gaps to the others. Scoring: +10 right, −5 wrong. A wrong answer locks that team out and passes the question to the next team in the queue.
6. **Grand Finale**: podium with the top 3 teams and the rest of the ranking.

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

## Questions

Admin → **Questions** tab:
- Add or edit questions with English and Malayalam text, options, the correct answer, host notes, AV cue notes, a per-question timer, and an image, audio or video file.
- **Excel import/export**: download the blank template, fill one row per question, then use *Import & replace all* or *Import & add*.
  Columns: `bank, order, label, question, question_ml, A, B, C, D, A_ml, B_ml, C_ml, D_ml, answer, answer_text, host_notes, cue_notes, timer_sec`.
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
4. Contestants scan the QR code (shown on `/` and in Admin → Settings), pick their team and enter PIN `1000`.
5. **Before doors open:** Admin → Settings → **Export JSON** backup to a USB stick.

State is saved to `data/show-state.json` automatically, so a restart or crash resumes where you left off.

## Cloud (Render)

`render.yaml` deploys the Docker image on Render's free tier (one instance only, because the buzzer timing lives in one process). Free-tier disk resets when the service sleeps or redeploys, so **export a JSON backup** after editing questions. Set `PUBLIC_URL` if the QR code shows the wrong address.

| Env var | Default | |
| --- | --- | --- |
| `PORT` | `3000` | |
| `DATA_DIR` | `./data` | where state and uploaded media are stored |
| `ADMIN_PASSWORD`, `HOST_PIN`, `ROOM_PIN` | `one2026`, `2026`, `1000` | first-boot defaults only |
| `PUBLIC_URL` | auto | base URL for the join QR code |

## Development

```bash
npm run dev     # server on :3000 + Vite on :5173 (proxied)
npm test        # engine tests
npm run build   # client build + typecheck
```

Stack: Node 22, Express, Socket.IO, React 18, Vite, Tailwind, TypeScript. Fonts (Cinzel, Inter, Noto Sans Malayalam, JetBrains Mono) are bundled, so it works offline. Sound effects are synthesised in the browser, so no audio files are needed.
