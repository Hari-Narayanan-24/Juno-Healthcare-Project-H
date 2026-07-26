"use client";

/**
 * Voice manager. One built-in default voice, plus any voices the
 * user records and labels themselves. Stored in localStorage so
 * voices survive across cases. The active voice speaks the user's
 * lines on the call.
 */

export interface SavedVoice {
  id: string;
  label: string;
  source: "default" | "cloned";
  /** ElevenLabs voice id, present once cloning succeeded */
  voiceId?: string;
  /** local recording kept for preview and late cloning */
  sampleB64?: string;
  sampleMime?: string;
  createdAt: number;
}

const LIST_KEY = "recourse-voices";
const ACTIVE_KEY = "recourse-voice-active";

export const DEFAULT_VOICE: SavedVoice = {
  id: "default",
  label: "Recourse voice",
  source: "default",
  createdAt: 0,
};

export function listVoices(): SavedVoice[] {
  try {
    const raw = localStorage.getItem(LIST_KEY);
    const own: SavedVoice[] = raw ? JSON.parse(raw) : [];
    return [DEFAULT_VOICE, ...own];
  } catch {
    return [DEFAULT_VOICE];
  }
}

export function saveVoice(v: SavedVoice) {
  const own = listVoices().filter((x) => x.source !== "default" && x.id !== v.id);
  localStorage.setItem(LIST_KEY, JSON.stringify([...own, v]));
}

export function removeVoice(id: string) {
  const own = listVoices().filter((x) => x.source !== "default" && x.id !== id);
  localStorage.setItem(LIST_KEY, JSON.stringify(own));
  if (getActiveVoiceId() === id) setActiveVoice("default");
}

export function getActiveVoiceId(): string {
  try {
    return localStorage.getItem(ACTIVE_KEY) || "default";
  } catch {
    return "default";
  }
}

export function setActiveVoice(id: string) {
  localStorage.setItem(ACTIVE_KEY, id);
}

export function getActiveVoice(): SavedVoice {
  const id = getActiveVoiceId();
  return listVoices().find((v) => v.id === id) || DEFAULT_VOICE;
}
