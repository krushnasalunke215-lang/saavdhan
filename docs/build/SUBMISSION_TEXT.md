# Saavdhan: submission text, 30-second pitch, 2-minute talk

Submit through the link in the approval email ("Build with Gemini: Pune Metro Hackathon Edition Entries", Luma), before 2:00 PM. Saavdhan has no Kaggle writeup, so do not submit on Kaggle.

Before pasting: replace `[LIVE URL]` and `[REPO URL]`, and pick the one sentence in section 1 that matches the officer voice you built.

---

## 1. Project description (under 250 words)

**Title:** Saavdhan (सावधान)
**Subtitle:** A practice "digital arrest" video call that teaches our parents to hang up before a real scammer calls.
**Track:** Civic and Community Tools

<!-- DESC START -->
Pune's senior citizens lost ₹100 crore in 136 "digital arrest" cases in 19 months (Pune cyber police). The scam is a video call: a fake officer in khaki keeps the victim on camera, cuts them off from family and demands an OTP. Talks and pamphlets teach the facts, but people panic under live pressure. Saavdhan lets them practise that pressure safely.

A son or daughter sets up the drill. The phone rings like a video call and "Inspector Rathod", a made-up officer, starts pressing. Gemini 3.8 Live hears the elder, watches their camera (if someone walks in, he orders them out, as real scammers do) and directs him: Gemini writes every line and Flash TTS speaks it in a Maharashtrian voice, in the elder's own language, Hindi or Marathi. The moment the elder reads out an OTP or agrees to pay, Gemini ends the drill with a function call and a calm Marathi coach takes over: "थांबा. हा फक्त सराव होता." If they hang up or call family: "शाब्बास!" Gemini then writes a scorecard: each trick (fear, hurry, secrecy, fake authority) with its time, the moment they could have escaped, and a short report for the family.

Built on the Pune Metro with Antigravity, the Gemini API and Cloud Run. Anam turns Gemini's audio into the officer's face.

Safety: made-up face, PRACTICE on every frame, it cannot call anyone, family consent, no OTP stored, every drill ends with 1930.

Live: [LIVE URL]
Code: [REPO URL]
<!-- DESC END -->

**Word count: 245 words** (rewritten at 03:00 on 5 Dec for say mode) (counted with `count_words.py` in this folder: plain whitespace tokens, the placeholders and the Marathi lines included). Pasting the real URL and repo link instead of the placeholders keeps it at 239. The models are not listed one by one on purpose: which ones run depends on tomorrow's voice choices, and the README lists them.

### 1a. If you fall back to the Gemini Live voice (no TTS quota left)

If the Flash TTS daily quota is gone and the officer has to use Gemini Live's own prebuilt voice, replace the sentence that starts "Gemini 3.8 Live hears the elder, watches their camera…" with:

> Gemini 3.8 Live hears the elder, watches their camera (if someone walks in, he orders them out, as real scammers do) and speaks as the officer in Hindi.

That version counts **228 words**, so you can add "Flash TTS gives the coach an Indian voice." if you like.

If you built the Indian-voice coach (`mr-in-assistant-1`), you may add "Flash TTS gives the coach an Indian voice." after the coach sentence (8 words): 247 words, still under 250. Count again with `count_words.py` after any edit.

### 1b. If something is cut tomorrow

- No avatar (still photo): delete "Anam turns Gemini's audio into the officer's face." (saves 8 words).
- No scorecard: replace the "Gemini 3.8 Flash then writes a scorecard…" sentence with "The coach names each trick he used and the moment they could have escaped." Do not describe anything the live app does not do; judges try it.
- No face counter: keep "watches their camera" only if the officer really reacts to a second person in your smoke test (step 6). Otherwise write "hears the elder and speaks as the officer".

---

## 2. Thirty-second spoken pitch (about 80 words)

> Two weeks ago in Kothrud, an 84-year-old retired teacher lost ₹45 lakh to a video call from a fake police officer. Pune seniors have lost ₹100 crore this way. Saavdhan gives them the call first, as practice. Inspector Rathod, a made-up officer powered by Gemini, pressures them in Hindi, hears them and sees their camera. The moment they read out an OTP, the call stops and a calm Marathi coach takes over. Then a scorecard shows every trick. A fire drill for our parents.

---

## 3. Two-minute presentation talk track (with the live demo)

Deck: `deck\deck.pdf` or `deck\deck.pptx` (speaker notes are in the PPTX). Setup: the phone is mirrored to the projector or held up to the room camera; one teammate plays the elder, one is ready to walk into the frame. Open the live URL and tick consent **before** you start talking. Fallback if the call fails: play the recorded video (`VIDEO_SCRIPT.md`) and say "this is the same app, recorded this morning on the train".

| Time | Slide | Say (about 270 words) |
|---|---|---|
| 0:00 | 1 Title | "Two weeks ago in Kothrud, an 84-year-old retired teacher lost ₹45 lakh to a video call from a 'police officer'. This is Inspector Rathod. He is not real: we made his face up, so our parents can meet him first, in a practice call." |
| 0:15 | 2 Problem | "Pune's seniors lost ₹100 crore in 136 digital-arrest cases in 19 months. Across India, more than 1 lakh senior citizens reported cyber fraud last year." |
| 0:24 | 3 Scam | "The script never changes: a parcel with drugs, a uniform on video, 'you are under digital arrest, stay on camera, tell no one, read me the OTP'. A scam checker can't help here: the victim is on camera and told not to hang up. What helps is having practised it." |
| 0:42 | 4 Demo, **live** | "So let's practise." *(Answer the call.)* "It rings like a real video call." *(Elder: "मैंने कोई पार्सल नहीं भेजा।")* "He hears me." *(Teammate walks in.)* "He sees my camera: 'send him out'." *(Elder reads "472915".)* "Now I read out the OTP… and it stops. 'थांबा. हा फक्त सराव होता.' A calm Marathi coach explains what just happened." *(Tap See scorecard.)* "Every trick, when it came, and the moment I could have escaped." |
| 1:22 | 5 Gemini | "Gemini does all of it. 3.8 Live hears Hindi and Marathi, watches the camera, speaks as the officer and ends the drill with a function call. A second Gemini session is the Marathi coach. 3.8 Flash writes the scorecard. In our tests it flipped correctly 23 times out of 23." |
| 1:37 | 6 Safety | "Could a scammer build this? AI makes fake-officer calls cheaper every month, so the defence has to use the same AI. Ours is locked: in-app only, PRACTICE on every frame, a made-up face, family consent, no OTP stored." |
| 1:50 | 7 + 8 | "Next: drills with Pune's senior-citizen groups, banks and police. Saavdhan: a fire drill for our parents. Try it yourself at this URL." |

Notes for the speaker:
- If you built option 3, change slide 5 to: "3.8 Live hears Hindi and Marathi, Flash-Lite decides the officer's next line and Flash TTS speaks it in an Indian voice; a flip marker in its reply ends the drill." (The 23/23 figure comes from the Live function-call test; in option 3 the live-page tests flipped on the marker or the safety nets.)
- If the face counter was not built, skip the "teammate walks in" beat and do not claim "he sees my camera" unless you saw it work on the smoke test.
- Do not pitch "we found a weakness in Google". The judges are Google experts. Say "AI makes these calls cheaper, so the defence has to use AI too" (competitor analysis, section 7).
- One differentiating sentence to keep ready (without naming other teams): "Scam checkers help once you suspect something. A digital-arrest victim never gets there: he is on camera, scared and told not to hang up."
