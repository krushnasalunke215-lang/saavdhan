# FINAL SWITCH: Gemini on Vertex AI with the hackathon credits (5 Dec, 11:40)

This file overrides every Gemini endpoint in `ANTIGRAVITY_BUILD.md` and `PROMPTS.md`. Read it before step 4.

## Why

- The free Gemini Developer API key allows only **10 TTS requests per day**, about one practice call. Not enough for testing and judging.
- GDG gave us credits on Google Cloud project **`gdp-event-ciuati`** (project number 806942093715, same Google account).
- A **Vertex AI API key** on that project was tested at 11:30: Flash-Lite 1.8 s, Gemini 3.8 Flash 3.1 s, Marathi TTS `mr-in-assistant-2` 11 of 12 requests OK (first audio 1.0-2.1 s; the one failure was a short per-minute limit from 12 requests in a row), Gemini Live setup OK.
- **This key only works on the Vertex endpoints below.** On `generativelanguage.googleapis.com` it returns 403 `API_KEY_SERVICE_BLOCKED`.

## What to change (the only change)

`.env`: `GEMINI_API_KEY=<the new Vertex key from the hackathon project>` (the user has it; never commit it).

| | Old (free key, do not use) | New (Vertex, use this) |
|---|---|---|
| Live websocket | `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent` | `wss://us-central1-aiplatform.googleapis.com/ws/google.cloud.aiplatform.v1beta1.LlmBidiService/BidiGenerateContent` |
| Live auth | header `x-goog-api-key` | header `x-goog-api-key: <GEMINI_API_KEY>` (same) |
| Live model string | `models/gemini-3.8-live` | `publishers/google/models/gemini-3.8-live` |
| REST streaming | `https://generativelanguage.googleapis.com/v1beta/models/<model>:streamGenerateContent?alt=sse` | `https://aiplatform.googleapis.com/v1/publishers/google/models/<model>:streamGenerateContent?alt=sse&key=<GEMINI_API_KEY>` |
| REST one-shot | `.../v1beta/models/<model>:generateContent` | `https://aiplatform.googleapis.com/v1/publishers/google/models/<model>:generateContent?key=<GEMINI_API_KEY>` |

Everything else stays the same: the Live setup message (voices, `languageCode`, `realtimeInputConfig` with `END_SENSITIVITY_HIGH` + `silenceDurationMs: 300`, the `say` and `flip_to_coach` tools with `behavior: NON_BLOCKING`, `toolResponse` with `scheduling: SILENT`, input/output transcription), the TTS request body, the models (`gemini-3.8-live`, `gemini-3.8-flash-tts`, `gemini-3.5-flash-lite`, `gemini-3.8-flash`).

Facts the agent must not get wrong:
- Vertex Live accepts **only `responseModalities: ["AUDIO"]`** (TEXT closes with 1007). That is why the officer uses the `say(text)` tool.
- Vertex Live accepts **only prebuilt voices** (Charon, Kore, ...). The Marathi voices `mr-in-assistant-2` / `mr-in-assistant-1` work **only in TTS** (`gemini-3.8-flash-tts`).
- The key goes in the URL as `key=` for REST, and in the `x-goog-api-key` header for the websocket. It must never reach the browser.
- On REST HTTP 429: wait 1 s, retry once. There is no daily TTS cap on Vertex, so **remove the 10-per-day fallback logic** (no `gemini-3.8-flash-lite-tts`).
- The scorecard may use `gemini-3.8-flash` again (fast on Vertex). If it is slow (> 8 s), use `gemini-3.5-flash-lite`.

## Prompt to paste into Antigravity (one message)

> Switch every Gemini call in this project from the Gemini Developer API to Vertex AI. Change nothing else.
> 1. Gemini Live websocket URL: `wss://us-central1-aiplatform.googleapis.com/ws/google.cloud.aiplatform.v1beta1.LlmBidiService/BidiGenerateContent`. Keep the header `x-goog-api-key` with `process.env.GEMINI_API_KEY`. Model string: `publishers/google/models/gemini-3.8-live`. Do not change the setup message, the tools or the toolResponse.
> 2. Every REST call: `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:streamGenerateContent?alt=sse&key=${process.env.GEMINI_API_KEY}` (or `:generateContent?key=...` for one-shot calls). Same request body as before.
> 3. On HTTP 429 wait 1000 ms and retry once. Delete any code that switches to `gemini-3.8-flash-lite-tts`.
> 4. Make sure no log line prints the full URL with the key (use the existing `scrub()`).
> Then run `npm start`, open the page, start one call and tell me the server log lines for the Live setup and the first TTS request.

**Done when:** the server log shows the Live setup completed and the first officer line is heard in the Marathi voice.

## Cloud Run: deploy to the hackathon project

The build permission is already granted on `gdp-event-ciuati` (11:35), and the APIs are enabled (Gemini, Vertex AI, Cloud Run, Cloud Build, Artifact Registry).

```powershell
gcloud config set project gdp-event-ciuati
gcloud run deploy saavdhan --source . --region asia-south1 --allow-unauthenticated --timeout 3600 --session-affinity --set-env-vars "GEMINI_API_KEY=<key>,ANAM_API_KEY=<key>,ANAM_AVATAR_ID=4fb9e05e-489f-4d7e-b7b9-5096fcb3efae,ANAM_API_KEY_2=<key>,ANAM_AVATAR_ID_2=9e355ce4-bcc4-4a51-9ee5-f73fbf1a72b5"
```

Type the keys into the terminal yourself; do not let the agent write them into any file other than `.env`.
