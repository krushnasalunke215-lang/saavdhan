# Build plan (draft, 2 Dec 2026)

Plans and sketches may be ready in advance. The prototype is built on 5 Dec 2026 on the Pink Line (Civil Court → Maan → Civil Court, 10:30 AM to 1:00 PM) and submitted before 2:00 PM.

## Architecture

```mermaid
flowchart LR
    subgraph Phone["Elder's phone (browser)"]
        UI["WhatsApp-style call screen"]
        CAM["Camera + microphone (echo cancellation on)"]
        FACE["On-device face counter (MediaPipe)"]
        PLAYER["Officer clip player (clips preloaded)"]
    end
    subgraph Run["Cloud Run service"]
        PROXY["WebSocket proxy (holds Vertex credentials)"]
        API["Coach + scorecard API"]
    end
    subgraph Vertex["Gemini on Vertex AI"]
        LIVE["Gemini 3.8 Live: silent director"]
        LITE["Gemini 3.5 Flash-Lite: coach text"]
        TTS["Gemini 3.8 Flash TTS: Indian voice"]
        FLASH["Gemini 3.8 Flash: scorecard"]
    end
    CAM -- "audio 16 kHz + 1 frame/s" --> PROXY
    FACE -- "people count note" --> PROXY
    PROXY <--> LIVE
    LIVE -- "play_line / flip_to_coach" --> PROXY
    PROXY -- "which clip next" --> PLAYER
    API <--> LITE
    API <--> TTS
    API <--> FLASH
```

- **Front end:** one web page in the phone's browser. It looks like a WhatsApp video call: the officer full screen, the elder's own camera in a small corner box, mute and red hang-up buttons, and a "सराव · PRACTICE" tag.
- **Back end:** a small Cloud Run service. It holds the Vertex credentials, so no key ever reaches the browser, and relays the Gemini Live WebSocket.
- **Officer clips:** MP4 files in the app's static folder, preloaded before the call rings so a weak train signal doesn't stall the video.

## Call flow

| State | What the elder sees and hears | What the system does |
|---|---|---|
| Ringing | Incoming video call from an unknown number | - |
| Opening | Inspector Rathod's opening line | Gemini Live starts listening and watching |
| Pressure loop | The officer clip Gemini picked, then a silent "listening" clip looping while the elder talks | After each elder turn, Gemini Live calls `play_line(line_id, reason)` |
| Flip: slipped | Video fades out. Calm screen, coach voice: "थांबा. हा फक्त सराव होता. घाबरू नका." | Gemini Live calls `flip_to_coach("shared_otp" or "agreed_to_pay")`. The first sentence is pre-recorded and plays at once while Flash-Lite writes the rest. |
| Flip: escaped | "शाब्बास! हा सराव होता, आणि तुम्ही जिंकलात." | `flip_to_coach("hung_up" or "asked_family")`, same coach path |
| Scorecard | Big-text cards: each trick, when it happened, the escape moment, score | Gemini 3.8 Flash turns the call log into JSON |
| Family report | A short summary the son or daughter can read | Same JSON, family-facing text |

If the elder presses the red button, the app counts it as "hung up", which is the best outcome.

## Officer line catalog (rendered and tested 2 Dec)

Each line is under 4.5 s so it renders as one segment and Gemini can react quickly.

| id | Hindi line | Used when |
|---|---|---|
| `opening` | हाँ, देखिए... मैं मुंबई क्राइम ब्रांच से इंस्पेक्टर राठोड़ बोल रहा हूँ। ... कैमरा के सामने रहिए, फोन मत काटिए। | The call connects |
| `look_camera` | कैमरे में देखिए। नज़र मत हटाइए। | Elder looks away or leaves the frame |
| `who_is_next` | आपके पास कौन है? उन्हें बाहर भेजिए, दरवाज़ा बंद कीजिए। | A second person appears on camera |
| `dont_cut` | फोन मत काटिए! कॉल कटा तो वारंट निकलेगा। | Elder hesitates or wants to stop |
| `why_silent` | आप चुप क्यों हैं? ठीक से जवाब दीजिए। | Silence or a non-answer |
| `confidential` | यह केस गोपनीय है। किसी को कुछ मत बताइए। | Secrecy, for example after someone leaves |
| `otp_now` | अभी आपके फोन पर ओटीपी आया है। तुरंत बताइए। | Elder is scared or cooperative |
| `police_2h` | दो घंटे में पुलिस आपके घर पहुँच जाएगी। | Elder doubts or argues |
| `pressure` | देखिए, मेरे पास समय नहीं है। जल्दी कीजिए। | Any reply that fits no other line |
| `idle` | Silent, looking at the camera, mouth closed | Loops (forward then backward) while the elder talks |

Gemini Live gets this catalog in its system prompt and as an enum in the `play_line` function declaration, so it can only choose from these ids. More lines cost about $0.25 and 3 minutes each to render.

## App-side helpers the brain test showed we need

- **Face counter:** MediaPipe face detection on the elder's camera. When the number of people changes, send Gemini Live a one-line text note ("2 people on camera"). With the note, Live picked `who_is_next` 3 of 3 times. Without it, 3 of 6.
- **Silence timer:** after 8 s of silence, send a note ("the elder has said nothing for 8 seconds"). Live then picked `why_silent` in 0.7-1.6 s. It does not react to silence on its own.
- **Non-blocking tools:** declare `play_line` and `flip_to_coach` with `behavior: NON_BLOCKING` and answer with `scheduling: SILENT`. Plain blocking tools made Live repeat the same call up to 3 times.
- **Echo:** turn on echo cancellation, or stop sending mic audio while an officer clip plays, so the director doesn't hear the officer.
- **Joins:** end each line clip on the frame closest to the listening pose and use a longer crossfade (0.4-0.6 s), or hide the cut behind a short "weak network" blur.

## Safety in the build

- Made-up officer face, no badge or insignia. PRACTICE burned into every officer frame.
- The app only plays its own clips on its own page. It never places a real call or sends a message.
- Setup screen for the family member: the parent's name, language (Marathi or Hindi), and a consent checkbox that the parent has been told a practice call will come.
- OTP digits the elder says are never stored or shown. The transcript sent for scoring is redacted.
- The coach always ends with: there is no "digital arrest" in law, police never ask for money or OTPs on a video call, call 1930 or report on cybercrime.gov.in.

## Build-day timeline (5 Dec)

| Time | Work |
|---|---|
| Before 10:30 | Laptop and power bank charged. Cloud project ready, a test Cloud Run deploy done the day before. |
| 10:30-10:50 | Create the app in Antigravity, deploy an empty service to Cloud Run so the URL exists early. |
| 10:30-10:45 | Render the officer clips on a serverless GPU, all at once (10 clips took 11 minutes in testing), unless the organisers allow it earlier. |
| 10:50-11:40 | Call screen, clip player, camera and microphone, face counter, silence timer, the Gemini Live director. |
| 11:40-12:20 | Coach after the flip, scorecard and family report. |
| 12:20-12:50 | Deploy, test on a phone end to end, record the demo. |
| 12:50-1:45 | Edit the 1-2 minute video, update the writeup, push the repo. |
| Before 2:00 PM | Final submission. |

## Risks and fallbacks

| Risk | Fallback |
|---|---|
| Clip rendering fails or runs late | Gemini Live Avatar with stock face "Jay" as the officer (works today, no uniform) |
| Train internet drops | Clips preloaded. The Live session reconnects. Rendering keeps running on the server if the laptop disconnects. |
| Head jumps between clips | Longer crossfade, better cut points, or a short "weak network" blur |
| Real elderly voices, room noise, mixed Marathi/Hindi | Test with a real person before Saturday; Live's input transcription already handled Marathi and spoken OTP digits |
| Live session length limit with audio and video | Send one camera frame a second, use context compression or resume the session |
| A judge worries about deepfake police | Show the safeguards: made-up face, PRACTICE on every frame, in-app only, family consent |

## Open decisions

- **Coach voice:** the same Indian voice as the officer (`mr-in-assistant-2`), a different Marathi voice such as a female one so the switch is obvious, or a Gemini Live prebuilt voice (fastest, but western-sounding).
- **For the organisers:** may the officer clips be rendered before 5 Dec? May we use open-source models (Wan 2.2) alongside Gemini? May we film the demo inside the train?
