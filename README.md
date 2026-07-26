# Recourse

**They said no. Say it back, better.**

## The problem

Every year, health insurers deny claims that should have been paid.
The appeal process is designed to wear people down: a letter full of
jargon, a policy document nobody reads, and a phone call where a
trained rep says "that's our assessment" until you give up. Most
people do give up. Not because they're wrong, but because arguing
with an insurer takes knowledge, confidence and language they don't
have. If English isn't your first language, it's even harder.

## What Recourse does

Recourse is an AI claims advocate. You paste the denial letter your
insurer sent you, and it does what a good advocate would:

1. **Reads the letter against the insurer's own policy wording.**
   We captured the real published documents (Aviva's Healthier
   Solutions terms, Bupa's By You policy guide) into a vector store.
   Nothing is made up, and you can read every clause in the app.
2. **Gives you a straight answer.** Winnable, worth disputing, or
   honestly not claimable, with the exact clauses that decide it and
   your chance of recovery.
3. **Takes the call with you.** A live debate room where the
   insurance agent is the human on the other side. Hold the mic
   while they speak; your AI agent listens, thinks, and argues back
   out loud, in your own cloned voice, in your own language. Or flip
   one toggle and speak yourself, translated live. A coach feeds the
   next point every turn.
4. **Leaves you with proof.** Every conversation is saved as a
   numbered case: full transcript, outcome, and a ready-to-send
   appeal letter, retrievable any time from the Cases tab.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Works immediately with a built-in demo case. For live AI, create
`.env.local` next to `package.json` (the Keys tab in the app shows
the exact block):

```
LLM_API_KEY=your_openai_key
ELEVENLABS_API_KEY=your_elevenlabs_key
NEXT_PUBLIC_FORCE_DEMO=false
```

OpenAI powers the letter analysis, the live rep, the coach and the
semantic policy matching. ElevenLabs powers push-to-talk
transcription, voice cloning and every spoken line.

## The demo

`demo/recourse-demo-voiced.mp4` is a one-minute narrated walkthrough
of the whole flow. `demo/DEMO-SCRIPT.md` has the matching pitch
script if you'd rather present it live.

## Stack

Next.js 15 · Space Grotesk + Inter (self-hosted) · OpenAI (analysis,
debate, embeddings) · LangChain (policy chunking + retrieval) ·
ElevenLabs (speech in, speech out, voice cloning) · file-backed case
database with a Supabase-ready schema in `supabase/schema.sql`.

All configuration lives in `config/app.config.ts`.
