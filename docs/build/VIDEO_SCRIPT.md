# Saavdhan: demo video script (1:30-1:50)

Record tomorrow between 12:30 and 1:30, on the deployed Cloud Run URL, after the smoke test passes. Judges watch only the first 2 minutes, so the hook comes in the first 5 seconds and the whole video stays under 1:50. Luma lists the video as optional (1-2 minutes), but it is also the fallback if the live demo fails at judging.

## Before you record (5 minutes)

- **Cast.** One teammate plays the elder (say so in the end card: "teammate playing the elder"). A second teammate walks into the frame on cue. A third records.
- **Phone.** Android Chrome on the live URL with `?judge=1` (skips setup, shows the "what Gemini noticed" ribbon). Do Not Disturb on. Brightness up. Volume up. If the coach is too quiet, use wired earphones only for the elder and record the screen's internal audio.
- **Recording (pick one).**
  - **A (preferred): the phone's built-in screen recorder** with "media sounds and microphone". It captures the call screen, the officer's voice and the elder's voice in one file.
  - **B: laptop.** Open the URL in Chrome with a phone-sized window, record with Xbox Game Bar (Win+Alt+R) or OBS. Use the laptop camera as the elder's camera.
  - **B-roll (optional, any phone):** 3-5 s of the elder's face reacting, and the second teammate walking in. Film the train window or the metro sign for 2 s if the organisers allow filming in the train (ask at check-in).
- **Sound.** A moving train is loud. Record in the quietest corner of the coach, or on the platform or concourse after 1:00. The Gemini Live end-of-speech is set to 300 ms of silence, so a loud background can delay replies.
- **Digits.** Use only the made-up OTP **472915**. Never read a real bank SMS on camera.
- **Anam minutes.** Each take is one avatar session of about 2 minutes. Plan 2 takes for the main call and 1 short take for the "शाब्बास!" ending. Check the minutes left first. If minutes run out, record with `?avatar=off&judge=1` (still photo, same Gemini voice) and say so in the caption.

## Shot list and captions

Captions: white, bold, bottom third, max 8 words per line. Officer and coach lines get a small translation caption under the subtitle the app already shows.

| Time | Shot | Audio | On-screen caption |
|---|---|---|---|
| **0:00-0:05** | **HOOK.** Phone fills the frame: Inspector Rathod mid-opening line, staring into the camera, PRACTICE tag visible. | Officer: "मैं मुंबई क्राइम ब्रांच से इंस्पेक्टर राठोड़ बोल रहा हूँ… कैमरा के सामने रहिए, फोन मत काटिए।" | 0:00 "This police officer is fake." · 0:02 "Calls like this cost Pune's seniors ₹100 crore." |
| 0:05-0:14 | Title cards over dark background (or B-roll of the elder's face). | Soft room tone only. | "136 digital-arrest cases in Pune · 19 months" · "Nobody practises the real thing: a video call." |
| 0:14-0:20 | Logo card: सावधान · SAAVDHAN. Then the setup screen, a finger ticks the consent box. | – | "A practice call. The family sets it up." |
| 0:20-0:26 | Ringing screen → answer. | Ring tone, then the opening line continues. | "It rings like a real video call." |
| 0:26-0:38 | Elder replies; officer answers. Ribbon shows "👂 heard…" and "🗣 reply in ~3 s". | Elder: "मैंने कोई पार्सल नहीं भेजा।" Officer (live reply, for example the 2-hours threat). | "Gemini hears him…" · translation of the officer's reply |
| 0:38-0:50 | Second teammate steps into the elder's camera view. Ribbon: "👁 2 people on camera". | Officer orders them out (for example "आपके पास कौन है? उन्हें बाहर भेजिए।"). | "…and sees who walks in." · "Isolation: the scammer's key trick." |
| 0:50-0:58 | Officer pressures for the OTP; elder hesitates, then reads it out. | Officer: OTP demand. Elder: "हाँ… चार सात दो नौ एक पाँच।" | "The moment he reads the OTP…" |
| 0:58-1:10 | Ribbon "🛠 flip_to_coach(shared_otp)", call fades to the green coach screen. | Coach: "थांबा. हा फक्त सराव होता. घाबरू नका." and one more sentence. | "Stop. This was only practice. Don't be afraid." |
| 1:10-1:16 | **Cut to the second take:** a different "elder" moment: "मी माझ्या मुलाला फोन करतो" (or presses the red button). | Coach: "शाब्बास! हा सराव होता, आणि तुम्ही जिंकलात." | "Hang up or call your son: शाब्बास!" |
| 1:16-1:30 | Scorecard: score, escape-moment card, 2-3 trick cards, family report. Slow scroll. | Quiet. | "Every trick. When it came." · "The moment he could have escaped." · "A report for the family." |
| 1:30-1:40 | One card: "Gemini 3.8 Live hears, sees, speaks and decides · Gemini 3.8 Flash scores · Built on the Pune Metro with Antigravity + Cloud Run". | – | (the card is the caption) |
| 1:40-1:48 | End card: सावधान · "A fire drill for our parents." Live URL. "1930 · cybercrime.gov.in". Small: "Made-up face · PRACTICE on every frame · teammate playing the elder". | – | – |

Total: about 1:48. If the call runs long, cut the 0:05-0:14 title cards first, then shorten the scorecard scroll.

**No face counter, or the Live-voice fallback:** if the face counter did not work, drop the 0:38-0:50 shot and its "sees" caption, and change the 1:30 card to "Gemini 3.8 Live hears · Flash-Lite decides · Flash TTS speaks · 3.8 Flash scores". Show only what the live app really does: judges will try it.

## Editing (15 minutes, phone or laptop)

1. Trim the screen recording to the takes you need (any editor: Google Photos, CapCut or Clipchamp).
2. Add the captions above. Keep the app's own subtitles visible.
3. Add the 3 cards (title, Gemini card, end card). Plain dark background, the same gradient title style as the deck, or screenshots of deck slides 1, 5 and 8 (`deck\preview\slide_1.jpg`, `slide_5.jpg`, `slide_8.jpg`).
4. Check: under 1:50, the hook at 0:00, the PRACTICE tag visible in every officer shot, no real digits, no key or URL with `?key=` on screen.
5. Export 1080p MP4. Upload where the submission form asks (or YouTube unlisted) and keep the file on the laptop for judging.
