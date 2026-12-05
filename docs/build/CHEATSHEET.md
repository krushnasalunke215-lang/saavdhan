# Saavdhan build day · one page for your phone

> **11:40 UPDATE: use Vertex AI, not the free key.** Every Gemini endpoint below has been switched to Vertex (hackathon project `gdp-event-ciuati`). Read `VERTEX_SWITCH.md` first. There is no daily TTS cap on Vertex: ignore any '10 requests per day' / `gemini-3.8-flash-lite-tts` fallback text below. Deploy with `--project gdp-event-ciuati`.



**Submit by 14:00** · Luma link · repo public · Cloud Run URL public · deck `deck/deck.pdf` · description in `SUBMISSION_TEXT.md` (239 words)

## Before the train
- [ ] Antigravity open, signed in as krushnasalunke215
- [ ] At check-in: ask GDG to **link their credit billing account** to project `saavdhan` (ours is past due)
- [ ] `git pull` in `E:\...\saavdhan`
- [ ] Paste `AGENT_RULES.md` to the agent, save it as `AGENTS.md` and `GEMINI.md`
- [ ] Copy `secrets\saavdhan.env` to `app\.env` yourself. `.gitignore` first. Never paste a key in chat.
- [ ] Phones charged, hotspot on, **headphones** (without them the officer hears himself)

## The steps (paste one at a time, from ANTIGRAVITY_BUILD.md)

| # | What | Box | Done when |
|---|---|---|---|
| 0 | repo, `.env`, `npm install` | 10 | `git status` does not show `.env` |
| 1 | server + page shell | 15 | `/api/status` says `gemini: true`, `anam: [a1, a2]` |
| 2 | avatar on screen (2 accounts, still fallback) | 20 | the inspector appears and blinks |
| 3 | mic over one websocket | 15 | the server logs mic bytes |
| 4 | Live director: `say()` + `flip_to_coach()` | 25 | log shows a Hindi line pushing for the OTP |
| 5 | Flash TTS into the avatar + echo gate | 25 | you hear him, lips match, reply ~3 s |
| 6 | language rule + digit/keyword nets + timers | 15 | Marathi in, Marathi out; 6 digits end the drill |
| 7 | coach in the elder's language | 20 | green screen, instant first sentence, chips |
| 8 | UI (WhatsApp-style call, coach chips) | 20 | PRACTICE pill on every screen |
| 9 | `gcloud run deploy --source` | 15 | smoke test from the phone passes |
| 10 | judge mode, screenshots, submit | 15 | submitted |

## Cut ladder (when you are late)
1. step 8 polish → 2. coach follow-up questions (keep the debrief) → 3. camera frames to Gemini → 4. ambience sound → 5. judge mode.
**Never cut:** the flip to the coach, the PRACTICE label, the deploy.

## The numbers to say out loud
- Officer answers **2.3-3.1 s** after the elder stops (say tool 1.0-1.8 s + TTS 1.2-1.4 s + avatar ~1 s).
- The drill ends **1.1-1.2 s** after the OTP is read out, from Gemini's own tool call.
- Coach's first sentence: **instant** (pre-recorded), full debrief 2.5-2.8 s.
- Voices: officer `mr-in-assistant-2` (Maharashtrian male), coach `mr-in-assistant-1` (female).
- Avatar: Anam `cara-4`, expressivity 0.2, 768x1152, free plan 30 min a month per account, 170 s a session.

## Limits to admit, not hide
- Free Gemini key: **TTS is 10 requests per day per model** → that is why the balance should be paid or GDG credits linked; code falls back to `gemini-3.8-flash-lite-tts` and then to the Live voice.
- Anam free plan: one session at a time per account, 3 minutes per session → second account, then still photo.
- Tested with recorded elder voices, not with real elderly users.

## Emergency
- Deploy broken → demo from the laptop (`npm start`) on the hotspot, submit the URL when it works.
- Avatar broken → still photo + voice; it is a plan limit, say so.
- Gemini Live broken → `OFFICER_MODE=live` is the Live voice; if Live itself is down, there is no demo: show the recorded run `research\saavdhan_test\live_page\test_runs\say_mode_demo.webm`.
- Helpline in the demo: **1930**.
