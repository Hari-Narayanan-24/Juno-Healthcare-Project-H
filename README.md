# Recourse — push to talk against your insurer

They denied the claim. Talk them out of it.

Paste the denial letter your insurer sent you (or upload the document), see
your **real chance of recovering the money**, then debate the insurer with an
AI coach in your corner — **push-to-talk in your own language**, live
transcription + translation, chat mode when you can't speak out loud, and a
full recorded conversation + drafted appeal letter at the end.

Built for the Consumer Care track — targeting the "confusing bills and long
phone calls" problem head on. UK-flavoured (ICOBS 8.1, Financial Ombudsman
Service), but the flow works for any insurer and any letter.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Works **immediately with zero API keys**: two real UK case studies
(Aviva "pre-existing" denial · Bupa "no GP referral" denial) plus a
heuristic scanner for any letter you paste.

## Go live — one file, one env

Copy `.env.example` → `.env.local`, drop in your keys, set
`NEXT_PUBLIC_FORCE_DEMO=false`, restart. That's it.

| Key | What it unlocks |
| --- | --- |
| `LLM_API_KEY` (+ `LLM_BASE_URL`, `LLM_MODEL`, `LLM_PROVIDER`) | Real letter analysis, live insurer-rep debate, live coaching. **Any provider** — OpenAI, Groq, Anthropic, OpenRouter, Ollama… |
| `ELEVENLABS_API_KEY` | Real push-to-talk: your voice transcribed (any language), translated, and the rep's replies spoken aloud |
| `NEXT_PUBLIC_SUPABASE_URL` + keys | Auth + saved case history + document storage (`supabase/schema.sql`) |

Every knob — models, voices, languages, token budgets — lives in
**`config/app.config.ts`**. Change things there, nowhere else.

## The flow

1. **Home** — what Recourse does, one button in.
2. **Your letter** (`/start`) — paste or upload the denial, pick insurer + the
   language you'll speak. Two one-click sample cases if you have no letter handy.
3. **Scan** (`/scan`) — recovery-chance meter, the denial ground, and your
   points of leverage (strongest first, quoting the letter's own wording).
4. **Debate** (`/debate`) — the call. REC timer running, push-to-talk or chat,
   role-tagged voice notes (You / Insurer rep / Coach), original + translated
   text side by side, and the coach handing you the next point every turn.
5. **Result** (`/result`) — the outcome, the full recording transcript
   (downloadable), what to do next, and a drafted appeal letter.

## Stack

Next.js 15 (App Router) · hand-rolled design system (no UI framework) ·
provider-agnostic LLM adapter · ElevenLabs STT/TTS · Supabase (optional).
