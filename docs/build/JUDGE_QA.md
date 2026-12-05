# Saavdhan: the 12 likely judge questions

Short answers first (say this), then the backup facts (only if they ask more). Numbers come from our own tests (2-3 Dec 2026, `saavdhan\docs\feasibility.md`, `research\saavdhan_test\live_page\README.md`) and from `saavdhan\docs\research.md`. Threats and framing come from the competitor analysis (`.agents\tasks\competitors-2026-12-04.md`).

Golden rules on stage: show, don't argue (open the app); never pitch "we found a weakness in Google"; never show how to make a model play a real officer; don't name other teams.

---

### 1. "A scammer could use this. Isn't it dangerous?" (dual use)

**Say:** "AI is already making fake-officer calls cheaper, so the defence has to use the same AI. The same AI that powers the scam is the vaccine. And Saavdhan is locked: it runs only inside our page and cannot call or message anyone, PRACTICE is on every frame, the face is made up, the family consents, no OTP is stored. Even if someone pointed it at a real victim, the moment they read out an OTP it stops and a coach tells them never to share it. It is the worst scam tool you could build."

Backup:
- Scammers already do this with real people in real uniforms. The hard parts of the crime (mule accounts, phone numbers, the victim list) are not in our app.
- The persona and the prompts live on the server. The browser cannot change them.
- Companies run phishing drills for their staff. This is the same idea for our parents.

### 2. "Why Anam and not Google's own avatar?"

**Say:** "We tried Gemini Live Avatar first. It works, but only with stock faces in suits and studio light; a custom face returned 'project is not allowlisted for customized avatar feature'. A digital arrest only works on a victim if it looks like a uniformed officer at a police-station desk. So Gemini is the brain, ears, eyes, voice and scorer, and Anam only turns Gemini's audio into lip movement. Watch:" *(turn the avatar off: `?avatar=off`; the call still works with a still photo)* "the core is Gemini."

Backup: Anam runs in audio passthrough. It receives only the officer's audio, never the elder's microphone or camera (`disableInputAudio`). Ask-ahead: we checked with the organisers at check-in *(fill in their answer)*.

### 3. "Was this really built today?"

**Say:** "Yes. All app code was written today on the train in Antigravity; the commit history starts after 10:30 this morning. Before today we only did research and feasibility tests, as the rules allow, and we prepared assets: the officer image, the avatar face, the background sound, the prompts and 3 fixed audio lines."

Backup: open the repo's commit list on the phone. The 2-3 Dec test harness was not copied; the README lists exactly what was prepared before 5 Dec.

### 4. "How fast is it? Is the delay a problem?"

**Say:** "The officer starts answering about 3 seconds after you stop talking, including the avatar, in a Maharashtrian voice, in whichever language you spoke. Gemini decides to end the drill about 1 second after you read out the OTP, and the coach's first sentence is already playing. Real video calls over a phone network lag too, so it still feels like a call."

Backup (measured with the avatar, home Wi-Fi, 5 Dec, say mode = what we built): reply **heard 2.95 s** after the elder stopped (Gemini''s say() tool 1.6 s + TTS first audio 1.3 s + avatar); flip **1.09-1.19 s** after the OTP, from Gemini''s own tool call, in 3 of 3 runs; the coach''s pre-recorded first sentence is audible **1.2 s** after the flip and the generated debrief 2.5-3.4 s after it. Earlier pipelines for comparison: Live speaking itself 2.99 s (voice rejected as robotic), flash-lite + TTS 4.15 s. Brain test: median decision 1.44 s over 36 turns.

### 5. "What about privacy? Do you record the elder?"

**Say:** "Nothing is stored. There are no accounts and no database. Audio and a small camera frame once a second go to Gemini only during the call. The transcript lives in server memory and is dropped when the call ends. Any digits the elder says are removed before scoring, so no OTP ever reaches the scorecard. The family report is shown on screen; we never send it anywhere."

Backup: Anam never gets the elder's microphone or camera, only the officer's audio. Keys stay on the Cloud Run server; the browser only gets a 5-minute avatar session token. If we run on the free Gemini Developer API key (our Vertex billing is being restored), Google may use that traffic to improve its products, so we tell the family that and we store nothing ourselves; on Vertex AI (paid) the pricing page marks the data as not used for product improvement.

### 6. "Does it work for real elders?"

**Say:** "We tested it with an older Indian voice streamed in as a real microphone: 23 of 23 correct flips. Our team has also taken the call ourselves. We have not yet run it with real elderly users; that is the first pilot, with a senior-citizen group in Pune. The approach itself is backed: a CHI 2026 study with 144 older adults found that living through a simulated fraud improved their ability to spot fraud more than just watching."

Backup: designed for elders: big Marathi text, subtitles, the red button always counts as a win, calls last at most 2.5 minutes, and the coach is calm. In Nigdi, an 81-year-old who had just attended a police session recognised the script and saved his son from a ₹12 lakh digital arrest: a recent, concrete memory helps.

### 7. "How good is the Marathi?"

**Say:** "The officer and the coach both follow the elder: speak Marathi and they answer Marathi, speak Hindi and they answer Hindi, and we re-check that on every turn. The coach's first sentence is fixed and pre-recorded, so the most important line is always right: 'थांबा. हा फक्त सराव होता. घाबरू नका.' (or 'रुकिए। यह सिर्फ़ अभ्यास था।' in Hindi). The rest is generated by Gemini from the call log, in a Maharashtrian voice, not a robotic one."

Backup: the slips we saw (one Hindi word, one broken word) led to the fixed opener and a Marathi-only rule in the prompt. One Marathi line was once mis-transcribed through a browser mic; a keyword safety net and the red button cover that. Voices: officer `mr-in-assistant-2` (Maharashtrian male, Gemini Flash TTS), coach `mr-in-assistant-1` (female). Language detection is a marker-word rule on the transcript, counted over the call; in our runs the officer switched to Marathi on the elder's first Marathi sentence.

### 8. "What does one drill cost?"

**Say:** "About ₹40 per drill today with the avatar, mostly the avatar minutes. Gemini itself is under ₹10 per drill. Without the avatar, or at volume pricing, it drops to roughly ₹7-17."

Backup (estimate from list prices, not from our bill; about ₹88 to the dollar; a drill is about 2.5 min of call + 1.5 min of coach):
- Gemini 3.8 Live list price: audio in $0.005/min, audio out $0.018/min, video in $0.002/min ([Gemini API pricing](https://aistudio.google.com/docs/pricing)). About $0.06-0.08 per drill. Live re-bills the session context each turn, so we round up.
- Scorecard on Gemini 3.8 Flash: a few thousand tokens at $0.75/$3.75 per 1M (Vertex introductory price to 31 Dec 2026), under $0.02.
- Anam: $0.14 per extra minute on Explorer, from $0.04/min at enterprise volume ([anam.ai/pricing](https://anam.ai/pricing)). About 2.7 avatar minutes per drill: $0.38 (Explorer) or $0.11 (volume).

### 9. "How would this scale?"

**Say:** "Through the people who already worry about this: families share a link; senior-citizen associations run group drills at their meetings; banks add a drill for senior account holders; and Pune cyber police can end every awareness talk with a live drill instead of a pamphlet. A new scam script, like KYC or a courier call, is just a new prompt."

Backup: Cloud Run scales the server. The avatar plan sets how many calls run at once (Explorer: 3; higher plans: more), and the voice-only mode has no such limit. Repeat drills let a family see whether the escape moment comes earlier each time.

### 10. "What did you actually measure? Is the AI really deciding, or is it scripted?"

**Say:** "Gemini generates every officer line live and decides the end of the drill itself, with a function call. In our tests it flipped correctly in 23 of 23 runs, never refused to play the officer for this training use, and noticed a second person on camera 3 of 3 times with a face-count hint. We also keep simple safety nets, like 4 spoken digits or the red button, because a drill for elders must never miss the moment."

Backup:
- No refusals in any persona test (text and voice).
- Brain test: 23/23 correct flips, median decision 1.44 s over 36 turns; second person: 3/3 with an on-device face-count note, 3/6 without.
- Keyword safety net: 14/14 test lines correct, including no flip on "मैं अपने बेटे को फोन नहीं करूँगा".
- Off-language drift: 2 of 51 Live officer lines ended in a stray word; the server now cuts the line within about a second.
- Scorecard: transcript in, JSON out in 10.5 s, with 4 tricks, times and quotes.

### 11. "Won't this frighten elderly people?"

**Say:** "The family sets it up and tells the parent a practice call will come this week. PRACTICE is on the screen the whole time, the call lasts at most two and a half minutes, the red button always counts as a win, and the coach is warm: if they refuse, the first thing they hear is 'शाब्बास!'. A short, safe scare now is far better than a real one with their savings."

Backup: the coach always ends with the real rules: there is no "digital arrest" in Indian law, police never ask for an OTP or money on a video call, call family or 1930.

### 12. "How is this different from other scam apps?"

**Say:** "Scam checkers help once you suspect something. A digital-arrest victim never gets there: he is on camera, scared and told not to hang up. The practice drills we found are chat or voice only, but the real scam is a video call with a uniform and a police-station background. Saavdhan is the only drill we found where the officer sees you and reacts."

Backup: existing practice tools we checked: Scamdrill (chat), Thagi Drill (voice), Tellio (phone), ScamPrep and others (voice). Our three differences: a video call with a uniformed officer, Gemini watching the camera, and the flip to a Marathi coach at the exact moment of the slip.
