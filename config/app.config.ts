/**
 * ─────────────────────────────────────────────────────────────────
 *  RECOURSE · CENTRAL CONFIGURATION
 *  Every API key, model choice, voice, and behaviour switch for the
 *  whole app lives in THIS file (values come from .env.local).
 *  Change things here — nowhere else.
 * ─────────────────────────────────────────────────────────────────
 */

export const appConfig = {
  /** Product identity */
  brand: {
    name: "Recourse",
    tagline: "Push to talk against your insurer.",
  },

  /**
   * DEMO MODE
   * true  → the entire flow runs on the built-in case studies with a
   *         scripted debate. No API keys needed. Perfect for judging.
   * false → live mode: real STT, real TTS, real LLM coaching.
   * Auto: demo stays on until an LLM key is present.
   */
  demoMode:
    process.env.NEXT_PUBLIC_FORCE_DEMO === "true" ||
    (!process.env.LLM_API_KEY && !process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY),

  /**
   * LLM — provider-agnostic. Works with any OpenAI-compatible API
   * (OpenAI, Groq, Together, Mistral, OpenRouter, local Ollama…)
   * or Anthropic. Set LLM_PROVIDER to pick the wire format.
   */
  llm: {
    provider: (process.env.LLM_PROVIDER || "openai-compatible") as
      | "openai-compatible"
      | "anthropic",
    /** Base URL lets you point at ANY compatible host */
    baseUrl: process.env.LLM_BASE_URL || "https://api.openai.com/v1",
    apiKey:
      process.env.LLM_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.ANTHROPIC_API_KEY ||
      "",
    model: process.env.LLM_MODEL || "gpt-4o-mini",
    /** OpenAI embedding model powering the policy vector store */
    embeddingModel: process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
    /** Keep responses tight — we never burn tokens we don't need */
    maxTokens: Number(process.env.LLM_MAX_TOKENS || 400),
    temperature: 0.4,
  },

  /** ElevenLabs — speech-to-text, text-to-speech, and (optionally)
   *  a Conversational-AI agent that receives the whole conversation
   *  and argues the debate for you. */
  elevenlabs: {
    apiKey: process.env.ELEVENLABS_API_KEY || "",
    /** STT (Scribe) */
    sttModel: process.env.ELEVENLABS_STT_MODEL || "scribe_v1",
    /** TTS voice used for the insurer rep's spoken replies */
    repVoiceId: process.env.ELEVENLABS_REP_VOICE_ID || "21m00Tcm4TlvDq8ikWAM",
    /** TTS voice used when the coach speaks a suggestion aloud */
    coachVoiceId: process.env.ELEVENLABS_COACH_VOICE_ID || "pNInz6obpgDQGcFmaJgB",
    /** Stock voice that speaks the user's lines until they clone their own */
    userDefaultVoiceId: process.env.ELEVENLABS_USER_VOICE_ID || "EXAVITQu4vr4xnSDxMaL",
    /** Multilingual model so the cloned user voice speaks any language */
    ttsModel: process.env.ELEVENLABS_TTS_MODEL || "eleven_multilingual_v2",
    /** Optional: a ConvAI agent id — if set, the rep is driven by
     *  your ElevenLabs agent with the full transcript as context. */
    agentId: process.env.ELEVENLABS_AGENT_ID || "",
  },

  /** Supabase — auth + document storage + saved case history.
   *  Optional: the app runs fully in-browser without it. */
  supabase: {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    bucket: "case-documents",
  },

  /** Languages offered in the push-to-talk language picker */
  languages: [
    { code: "en", label: "English", flag: "EN" },
    { code: "ml", label: "മലയാളം · Malayalam", flag: "ML" },
    { code: "hi", label: "हिन्दी · Hindi", flag: "HI" },
    { code: "ta", label: "தமிழ் · Tamil", flag: "TA" },
    { code: "es", label: "Español", flag: "ES" },
    { code: "pl", label: "Polski", flag: "PL" },
  ],
} as const;

export type AppConfig = typeof appConfig;
