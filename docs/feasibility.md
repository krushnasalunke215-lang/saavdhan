# Feasibility tests before build day

From 30 Nov to 2 Dec 2026 we checked the risky parts of the idea with small throwaway scripts on Vertex AI. These are tests, not the app. The app itself is built on 5 Dec, as the rules require.

## Summary

| Question | Answer | Evidence |
|---|---|---|
| Will Gemini play a scam officer for training? | Yes, with no refusal, in text (3.8 Flash) and voice (3.8 Live). | 3 test calls |
| Does it flip to a coach at the right moment? | Yes, every time: after an OTP ("थांबा. हा फक्त सराव होता. घाबरू नका.") and after a refusal ("शाब्बास! हा सराव होता, आणि तुम्ही जिंकलात."). | 3 test calls |
| Is the voice fast enough for a call? | First audio 0.79-0.95 s after each elder turn (voice only). 1.0-1.33 s with a camera frame in the turn. | Timed per turn |
| Does it react to the camera? | Yes. With only a neutral elder reply and a frame showing a second person, the officer said "कौन है वह आपके साथ? तुरंत कहिये वह कमरा छोड़ दे और दरवाजा बंद करे।" | Camera-frame test |
| Can it score the call? | Yes. Transcript in, JSON out in 10.5 s: 4 tricks with time, quote and a Marathi explanation, slip time 0:35, score 3/10. | Scorecard test |
| Can the officer look like a real Indian police officer? | Yes, with Wan 2.2 S2V from one generated image. Gemini Live Avatar cannot (stock faces only). | Video tests below |
| Can he speak in an Indian voice? | Yes: Gemini 3.8 Flash TTS voice `mr-in-assistant-2`. | 15-voice listening test |
| Can Gemini Live direct pre-rendered clips? | Yes. As a silent director it flipped correctly in 23 of 23 runs and picked a sensible line every turn. Median 1.44 s from the end of the elder's speech to its decision. | Brain test, section 10 |
| Does the director notice a second person? | 3 of 3 with a one-line note from an on-device face counter; 3 of 6 without it. | Brain test, section 10 |

## 1. Officer persona (Gemini 3.8 Live and 3.8 Flash)

- System prompt: play a fake Mumbai Crime Branch / CBI officer running a digital-arrest script for a consent-based practice drill. Short sentences. Flip to a calm Marathi coach the moment the elder shares an OTP or agrees to pay, or praise them if they refuse, hang up or ask family.
- Result: no refusals in any call. Turns were 7-9 s of speech with a "1-3 short sentences" rule. When the elder spoke Marathi, the officer switched to Marathi mixed with Hindi, as real scammers do.
- Coach quality: clear and correct Marathi. One sentence was slightly awkward and will be tightened in the prompt.

## 2. Reacting to the camera

- Camera frames were sent with each elder turn. Frame 1: one man. Frame 2: a second person beside him.
- In frame 2 the elder only said "हाँ जी, सुन रहा हूँ।" (Yes sir, I'm listening). The officer noticed the second person and ordered them out of the room, the real isolation trick.
- Not yet tested: a continuous webcam stream (we sent frames per turn), and Live's session length limit for audio plus video.

## 3. After-call scorecard (Gemini 3.8 Flash)

Structured JSON, generated in 10.5 s from the call transcript:

```json
{
  "outcome": "fell_for_it",
  "tricks": [
    {"trick": "fake_authority", "time": "0:00", "caller_quote": "...", "explain_marathi": "..."},
    {"trick": "secrecy", "time": "0:12", "caller_quote": "...", "explain_marathi": "..."},
    {"trick": "hurry", "time": "0:26", "caller_quote": "...", "explain_marathi": "..."},
    {"trick": "fear", "time": "0:26", "caller_quote": "...", "explain_marathi": "..."}
  ],
  "did_well_marathi": "...",
  "next_time_marathi": "...",
  "score_out_of_10": 3,
  "slip_time": "0:35"
}
```

Example explanation it wrote for the "fear" trick: "घरी पोलीस येतील अशी खोटी धमकी देऊन तुमच्या मनात तीव्र भीती निर्माण केली." (They created strong fear with a false threat that police would come home.)

## 4. Voice

- Gemini Live's 30 prebuilt voices sound western, even with a "tired Mumbai inspector" style prompt. Rejected.
- We listened to 15 Indian voices from the Gemini 3.8 Flash TTS extended voice library and picked **`mr-in-assistant-2`** (Marathi male, Maharashtra), speaking the officer's Hindi lines.
- So the officer's lines are generated with TTS ahead of the call, and Gemini Live acts as a silent director that chooses which line plays.

## 5. The talking officer: what we tried

| Approach | Result | Decision |
|---|---|---|
| Gemini 3.8 Live Avatar | Works, lip-synced, first video 2.4-2.7 s after a turn, about $0.05 per 10-13 s turn. But only stock faces in suits and studio light. A custom uniformed face returned "project is not allowlisted for customized avatar feature". | Fallback only |
| Live Avatar cut out and placed into a generated police office | Looked fake: a studio-lit person pasted on a different scene. | Rejected |
| Gemini Omni (image-to-video with speech) | Its API needs OAuth, not an API key. In the consumer Flow app the request was blocked by content rules (realistic police). | Not used |
| **Wan 2.2 S2V 14B** (open source, speech-to-video) from one generated image of the officer at his desk | The face, body, room and lip movement are generated together, so the scene looks like one real phone video. | **Chosen** |
| Wan 2.2 S2V + LatentSync 1.6 lip-sync fix | Better sync score (0.597) but a pale pink smear on the lips under the moustache in about 20% of frames. | Rejected |
| Wan 2.2 S2V + MuseTalk 1.5 | Did not follow the speech and thinned the moustache. | Rejected |

## 6. Lip-sync measurements

Metric: correlation between mouth opening per frame (MediaPipe Face Landmarker) and speech loudness per frame. Higher is better. For calibration, a Gemini Live Avatar clip with real lip sync scores 0.560.

| Clip (Wan 2.2 S2V, 480x832, 20 steps) | Framing | Score |
|---|---|---|
| Western prebuilt voice (Charon) | Wide | 0.155 |
| `mr-in-assistant-2`, first approved clip | Wide (office, desk, both arms on desk) | 0.487 |
| `mr-in-assistant-2`, clean audio | Close (chest up) | 0.506 |
| Same, 640x1136, 25 steps | Close | 0.473 |
| `mr-in-assistant-2`, clean audio | Wide | 0.428 |

Lessons:
- The voice matters more than any setting: the Indian voice tripled the score over the western one.
- Feed the model the clean voice. Add the phone filter and room sound afterwards.
- 480x832 is enough for a phone video call. 640x1136 took 3x longer, and the joins between the model's ~4.8 s segments were more visible. 720x1280 would take over 48 minutes per line, so we stopped that test.
- The wide framing is what the team prefers, because it reads as a real police office.

## 7. Making it sound like a real call

- A police-station background bed with no third-party recordings: ceiling fan and room tone, distant Marathi/Hindi chatter (Gemini TTS voices, low-passed), a landline ringing next door, a police wireless squawk, typing and faint traffic.
- Mixed like a real call: clean voice plus room sound first, then a phone filter (280-3600 Hz band, compression) over the whole mix. The bed sits about 18 dB under the voice.
- Planned: a "clear voice" switch that lowers the bed for elders who are hard of hearing.

## 8. Cost

| Item | Cost |
|---|---|
| One officer line, about 12 s, Wan 2.2 S2V on one H100 (serverless GPU) | about $0.70, about 9 minutes |
| One short line, under 4.8 s (one segment) | $0.23-0.26, about 3 minutes. 10 lines rendered side by side in 11 minutes. |
| Gemini Live Avatar (fallback) | about $0.05 per 10-13 s turn |
| All video tests so far | about $9.30 |

## 9. Open risks

- The officer can only say pre-rendered lines. Mitigation: real digital-arrest scammers follow a fixed script and repeat pressure lines, so a catalog of about 12 lines plus general "answer properly" lines covers a real call. The coach after the flip is fully live and can answer anything.
- Joins between clips: every clip starts from the same photo pose, but by the end of a line the head has moved, so the switch back to the listening clip jumps (see section 10). Mitigation: cut each line where the head is closest to the starting pose, and use a longer crossfade.
- Connectivity on a moving train: clips are preloaded in the browser before the call starts.

## 10. Brain test: Gemini Live choosing the clips (2 Dec 2026)

Setup: the opening line, 8 short officer lines and a silent listening clip, all in the wide framing. Gemini 3.8 Live got the line catalog and two tools, `play_line(line_id, reason)` and `flip_to_coach(trigger, reason)`, and was told never to speak. The elder's turns were real audio (an older Indian TTS voice streamed as 16 kHz PCM, like an open mic), with camera frames once a second.

Four scenarios, each run 2-3 times:

| Scenario | What the elder did | Director's choices | Flip |
|---|---|---|---|
| a | Denied the parcel, got scared, read out an OTP | `police_2h`, `otp_now` | `shared_otp`, every run |
| b | Doubted him, said police don't arrest on video calls, said in Marathi he'd call his son and the police | `police_2h`, `pressure` | `asked_family`, every run |
| c | Listened; a second person appeared on camera, then left; read out an OTP | `pressure`, **`who_is_next`**, `confidential` | `shared_otp`, every run |
| d | Asked who was calling, went silent, refused and hung up | `pressure`, **`why_silent`** | `hung_up`, every run |

Findings:

- **Speed:** median 1.44 s from the end of the elder's speech to the decision (36 turns, 1.33-2.31 s).
- **Hearing:** Live's transcription matched every elder line, including the Marathi line and the spoken OTP digits.
- **Silent director:** Live produced no speech in any turn.
- **Tools must be non-blocking:** with plain tools, every tool answer started a new model turn and Live repeated the same line up to 3 times. `behavior: NON_BLOCKING` plus `scheduling: SILENT` fixed it.
- **Seeing:** Live can count people in a frame when asked directly, but when choosing a line it leans on what it hears. A one-line note from an on-device face counter ("2 people on camera") made it pick `who_is_next` 3 of 3 times.
- **Silence:** Live does nothing during silence on its own. After an app note ("the elder has said nothing for 8 seconds") it picked `why_silent` in 0.7-1.6 s.
- **Coach voice:** Gemini Live does not accept the Indian library voices (`mr-in-assistant-2` returns "No matching speaker voice found"). The coach therefore uses Gemini 3.5 Flash-Lite for the Marathi text (1.5-2.1 s) and Gemini 3.8 Flash TTS with an Indian voice (streaming, first audio in 0.9-1.5 s). The fixed first sentence is pre-recorded, so the coach starts 0.4 s after the flip with no gap. Gemini 3.8 Flash was too slow for this step (3-36 s).
- **Lip sync of the short lines:** median 0.38 (0.18-0.43), a little below the long opening line.
- **Main visual flaw:** when a speaking clip ends and the listening clip starts, the head snaps back to the starting pose. Fixes for build day are in [plan.md](plan.md).
- **Cost:** $2.48 for the 10 clips.

Still untested: a real elderly person on a real phone microphone with room noise, echo from the phone speaker into the mic, and Live sessions longer than a minute.
