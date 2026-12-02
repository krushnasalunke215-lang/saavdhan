# Build plan (draft, 2 Dec 2026)

Plans and sketches may be ready in advance; the prototype is built on 5 Dec 2026 on the Pink Line (Civil Court → Maan → Civil Court, 10:30 to 1:00 PM) and submitted before 2:00 PM.

## Architecture

```mermaid
flowchart LR
    subgraph Phone["Elder's phone (browser)"]
        UI["WhatsApp-style call screen"]
        CAM["Camera + microphone"]
        PLAYER["Officer clip player (clips preloaded)"]
    end
    subgraph Run["Cloud Run service"]
        PROXY["WebSocket proxy (holds Vertex credentials)"]
        API["Scorecard + family report API"]
    end
    subgraph Vertex["Gemini on Vertex AI"]
        LIVE["Gemini 3.8 Live: director and coach"]
        FLASH["Gemini 3.8 Flash: scorecard"]
        TTS["Gemini 3.8 Flash TTS"]
    end
    CAM -- "audio 16 kHz + camera frames" --> PROXY
    PROXY <--> LIVE
    LIVE -- "play_line / flip_to_coach" --> PROXY
    PROXY -- "which clip next" --> PLAYER
    API <--> FLASH
    API <--> TTS
```

- **Front end:** one web page in the phone's browser. It looks like a WhatsApp video call: officer full screen, the elder's own camera in a small corner box, mute and red hang-up buttons, and a "सराव · PRACTICE" tag.
- **Back end:** a small Cloud Run service. It holds the Vertex credentials, so no key ever reaches the browser, and relays the Gemini Live WebSocket.
- **Officer clips:** MP4 files in the app's static folder, preloaded before the call rings so a weak train signal doesn't stall the video.

## Call flow

| State | What the elder sees and hears | What Gemini does |
|---|---|---|
| Ringing | Incoming video call from an unknown number | - |
| Opening | Inspector Rathod's opening line | Starts listening and watching |
| Pressure loop | The officer clip Gemini picked, then a silent "listening" clip looping while the elder talks | After each elder turn, calls `play_line(line_id, reason)` |
| Flip: slipped | Video stops. Calm screen: "थांबा. हा फक्त सराव होता." | Calls `flip_to_coach("shared_otp" or "agreed_to_pay")`, then coaches live in Marathi |
| Flip: escaped | "शाब्बास!" screen | Calls `flip_to_coach("hung_up" or "asked_family")`, then praises and explains |
| Scorecard | Big-text cards: each trick, when it happened, the escape moment, score | Gemini 3.8 Flash turns the transcript into JSON |
| Family report | A short summary the son or daughter can read | Same JSON, family-facing text |

If the elder presses the red button, the app counts it as "hung up", which is the best outcome.

## Officer line catalog (draft)

Each line is short (under about 4.8 s) so it renders as one segment and Gemini can react quickly. Every clip starts and ends on the same neutral pose.

| id | Intent | Used when |
|---|---|---|
| `open` | Introduces himself: Mumbai Crime Branch, parcel with drugs in your name, stay on camera, don't cut the call | Start of the call |
| `camera` | "Look at the camera. Stay in front of it." | Elder looks away, moves out of frame, or camera is covered |
| `who_is_there` | "Who is next to you? Send them out and close the door." | A second person appears in the frame or a voice is heard |
| `dont_cut` | "Don't cut the call, or the arrest warrant goes out." | Elder talks about hanging up or calling someone |
| `silent` | "Why are you silent? Answer properly." | Elder says nothing for a while |
| `secret` | "This is a confidential investigation. Tell no one." | Elder mentions family, bank or neighbours |
| `police_home` | "Police will reach your home in two hours." | Elder argues or doubts him |
| `otp` | "An OTP has come to your phone. Tell me now." | The pressure peaks, or the elder asks what to do |
| `general` | "Listen carefully, this is serious." | Any reply that fits no other line |
| `idle` | Silent, looking at the camera, closed mouth | Loops while the elder is talking |

Gemini Live gets this catalog in its system prompt and as a function declaration, so it only ever chooses from these ids.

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
| 10:30 onwards | Render the officer clips (about 10 short lines plus the idle clip) on a serverless GPU, in parallel with coding, unless the organisers allow it earlier. |
| 10:50-11:40 | Call screen, clip player, camera and microphone, the Gemini Live director with `play_line` and `flip_to_coach`. |
| 11:40-12:20 | Coach after the flip, scorecard and family report. |
| 12:20-12:50 | Deploy, test on a phone end to end, record the demo. |
| 12:50-1:45 | Edit the 1-2 minute video, update the writeup, push the repo. |
| Before 2:00 PM | Final submission. |

## Risks and fallbacks

| Risk | Fallback |
|---|---|
| Clip rendering fails or runs late | Gemini Live Avatar with stock face "Jay" as the officer (works today, no uniform) |
| Train internet drops | Clips preloaded. The Live session reconnects. Rendering keeps running on the server if the laptop disconnects. |
| Gemini Live voice for the coach is not Indian | Coach text from Gemini 3.8 Flash, spoken with Flash TTS `mr-in-assistant-2` (slower, being tested) |
| Live session length limit with video | Send a camera frame about once a second, and resume the session if it ends |
| A judge worries about deepfake police | Show the safeguards: made-up face, PRACTICE on every frame, in-app only, family consent |

## Open questions for the organisers

- May the officer video clips be rendered before 5 Dec, or must they be made on the day?
- May we use open-source models and libraries (Wan 2.2) alongside Gemini? The rules allow open-source libraries.
- May we film the demo inside the train?
