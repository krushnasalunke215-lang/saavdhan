# HANDOVER: everything the team (and the Antigravity agent) needs to finish Saavdhan today

Written 5 Dec 2026, 11:45, from the planning chat that ran 30 Nov - 5 Dec. No keys in this file (keys are only in the local `.env`).
This is a summary of decisions and tested facts, not code. All app code is written today in Antigravity.

## Read order for the agent

1. `docs/build/AGENT_RULES.md`: paste as the first message. Obey it.
2. **`docs/build/VERTEX_SWITCH.md`: overrides every Gemini endpoint in the other files.**
3. `docs/build/ANTIGRAVITY_BUILD.md`: the 11 steps. Do them one at a time.
4. `docs/build/PROMPTS.md`: the exact prompt texts and tool declarations.
5. `docs/build/CHEATSHEET.md`: time boxes and what to cut.

## The product in one paragraph

Saavdhan (सावधान) is a practice "digital arrest" scam video call for elders in Pune. A WhatsApp-style call screen shows "Inspector Rathod, Mumbai Crime Branch", a made-up officer in khaki at his desk (a live Anam avatar). Gemini 3.8 Live hears the elder and sees their camera and decides every line; the officer pushes relentlessly for the OTP. The moment the elder reads out an OTP or agrees to pay, the call flips to a calm coach ("थांबा. हा फक्त सराव होता." / Hindi "रुकिए। यह सिर्फ़ अभ्यास था।"). If they refuse, hang up or say they will call family or police: "शाब्बास!" / "शाबाश!". Then the tricks used (fake authority, fear, urgency, secrecy, isolation) are shown, with the rule: police never arrest on a video call or ask for an OTP; cut the call; call family or 1930.

## Final design (all tested 2-5 Dec)

| Part | Decision | Measured |
|---|---|---|
| Officer brain | Gemini 3.8 Live as a **silent director**: tools `say(text)` and `flip_to_coach(trigger)`, `NON_BLOCKING`, toolResponse `SILENT`; system prompt says "YOU NEVER SPEAK ALOUD"; Live's own audio is dropped | say() 0.8-1.8 s after the elder stops |
| Officer voice | `gemini-3.8-flash-tts`, voice **`mr-in-assistant-2`** (Maharashtrian male). Charon was rejected as robotic | first audio 1.0-2.1 s |
| Total wait | elder stops -> officer heard, with the avatar | about 3 s |
| Language | opening line in Hindi; then the officer follows the elder's language (Marathi or Hindi), re-checked every turn; coach in the language the elder used most (Marathi if unclear) | officer switched on the elder's first Marathi sentence |
| Coach | voice `mr-in-assistant-1` (female); fixed first sentence pre-recorded (assets/), rest generated | starts 0.4 s after the flip |
| Flip | Gemini's `flip_to_coach` tool, plus safety nets: 4+ digits in the transcript, or explicit "I'll call my son/police" / "I'm cutting the call" phrases, or the red hang-up button | tool 0.8-1.2 s after the OTP, 5 of 5 runs |
| Camera | 1 JPEG/s to Live + a text note when the face count changes ("2 people on camera") | officer ordered the 2nd person out |
| Echo | while the officer is audible (+0.7 s) the page sends silence instead of the mic | stopped Live hearing itself |
| Language guard | strip Arabic/Urdu script and `<markup>` from any text before TTS | drift seen in 2 of 51 Live lines before |
| Avatar | Anam, **cara-4** (not 4.1-express), portrait 768x1152, expressivity **0.2**, calm style + closed-lips idle prompt (texts in PROMPTS.md); send nothing to Anam while the elder talks; `endSequence()` after each line | mouth p95 -30 %, head motion -45 %, 0 eye pops, lip sync 0.35 |
| Avatar accounts | account 1, then account 2 automatically on 429 / minutes used up; then the still photo `assets/officer.jpg` with voice only | both tested |
| Session limits | Anam free plan: 3-minute sessions, 1 at a time per account; flip at 2:38 | |

## What must not happen (rules and safety)

- Do not copy code from `research/` (last week's throwaway test harness, not in this repo anyway). Write fresh code today. First code commit after 10:30; commit after every step.
- Disclose prepared material: plans, prompts, the made-up officer face and avatar, the pre-recorded fixed sentences in `docs/build/assets/`.
- Real Gemini calls only. No canned replies.
- PRACTICE label always visible. Made-up face, no badge or police logo. The app never calls a real number. No OTP or ID is stored; never repeat digits.
- Never commit `.env`; never put a key in browser code or logs.

## Status at 11:45

- Repo docs pushed (`docs/build/`). App code: being written now in Antigravity.
- Gemini: Vertex key on the hackathon project works (see VERTEX_SWITCH.md). The old free key is capped; the old Vertex project is blocked by billing.
- Cloud Run: build permission granted on `gdp-event-ciuati`; deploy with `--project gdp-event-ciuati` (command in VERTEX_SWITCH.md).
- Antigravity on the build machine: only the free models are available (Neon/Argon need a paid plan). So: one small step at a time, paste the exact facts, and if the agent fails a step twice, write that piece by hand from the step's facts, then let the agent continue.

## Submission (before 14:00, via the link in the Luma approval email, not Kaggle)

- Description: `docs/build/SUBMISSION_TEXT.md` (245 words, under 250). Fill in the URL and repo.
- Public Cloud Run URL. Public repo: https://github.com/krushnasalunke215-lang/saavdhan
- Presentation: the 8-slide deck (on the pendrive: `deck.pdf` / `deck.pptx`), with a real screenshot, the URL, team names.
- Demo video (optional, 1-2 min): `docs/build/VIDEO_SCRIPT.md`.

## Pitch points (from the competitor analysis)

- Nobody else in the field built a drill, a video call or an avatar; the other scam entries are screenshot checkers. Our risk is execution only: make one call work reliably.
- Line: "Scam checkers help once you suspect something. A digital-arrest victim never gets there: he is on camera, terrified and told not to hang up. The only defence that works inside the call is having practised it."
- Wow moment: a teammate walks into the camera frame and the officer orders them out; then the OTP is read out and the call flips to the coach.
- Dual use: "AI is making fake-officer calls cheaper and more convincing, so the defence has to use AI too. Saavdhan is locked: in-app only, cannot call anyone, PRACTICE on every frame, made-up face, family consent, no OTP stored." Do not say "we found a weakness in Google".
- Why Anam: Google's Live Avatar custom faces need allowlisting; Gemini does the hearing, seeing, deciding, voice and coaching; Anam only draws the face from Gemini's audio.
- Offer "judge mode": let a judge take the call.
- Judge Q&A: `docs/build/JUDGE_QA.md`.
