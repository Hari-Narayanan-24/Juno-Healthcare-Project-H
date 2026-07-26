"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/store";
import { getSample } from "@/lib/samples";
import { buildTemplateDebate, buildTemplateOutcome } from "@/lib/templateDebate";
import { DebateTurn } from "@/lib/types";
import { appConfig } from "@/config/app.config";
import { getActiveVoice } from "@/lib/voices";

const LIVE_MAX_USER_TURNS = 6;

/** deterministic wave heights so each note looks distinct but stable */
function waveHeights(seed: number, n = 13) {
  const out: number[] = [];
  let x = seed * 9301 + 49297;
  for (let i = 0; i < n; i++) {
    x = (x * 233280 + 9301) % 233280;
    out.push(6 + (x % 17));
  }
  return out;
}

function speakLocal(text: string, role: "you" | "rep") {
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02;
    u.pitch = role === "rep" ? 0.85 : 1.05;
    window.speechSynthesis.speak(u);
  } catch {}
}

function playB64Mp3(b64: string) {
  try {
    new Audio(`data:audio/mpeg;base64,${b64}`).play();
  } catch {}
}

export default function CallPage() {
  const router = useRouter();
  const { session, update, hydrated } = useSession();

  const [turns, setTurns] = useState<DebateTurn[]>([]);
  const [holding, setHolding] = useState(false);
  const [thinking, setThinking] = useState<"rep" | "coach" | null>(null);
  const [mode, setMode] = useState<"talk" | "chat">("talk");
  const [chatText, setChatText] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const scriptRef = useRef<DebateTurn[]>([]);
  const cursorRef = useRef(0);
  const turnsRef = useRef<DebateTurn[]>([]);
  const feedRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<number>(0);
  const heldAt = useRef(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);

  const sample = getSample(session.sampleId);
  const live = !sample && session.analysis?.mode === "live-llm";
  const language = session.language || "en";
  const langLabel =
    appConfig.languages.find((l) => l.code === language)?.label.split("·")[0].trim() || "English";

  const pushTurn = (t: DebateTurn) => {
    turnsRef.current = [...turnsRef.current, t];
    setTurns(turnsRef.current);
  };

  /** Speak a line as the USER, with whichever voice is chosen on the
   *  Voices tab. Cloned ElevenLabs voice when available, the stock
   *  voice when keys exist, the browser voice on a dry run. */
  const speakAsUser = async (turn: DebateTurn) => {
    const spoken = turn.original || turn.text;
    const voice = getActiveVoice();
    try {
      const r = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          voice.source === "cloned" && voice.voiceId
            ? { text: spoken, voiceId: voice.voiceId }
            : { text: spoken, role: "user" }
        ),
      });
      if (r.ok) {
        new Audio(URL.createObjectURL(await r.blob())).play();
        return;
      }
    } catch {}
    if (voice.sampleB64 && spoken.length < 80) {
      // no key yet: at least let them hear their recorded voice
    }
    speakLocal(spoken, "you");
  };

  /* ── scripted path (samples and keyless custom letters) ── */
  const revealNextCoach = useCallback((from: number) => {
    const script = scriptRef.current;
    let i = from;
    const reveal = () => {
      if (i >= script.length) {
        setDone(true);
        setThinking(null);
        return;
      }
      const t = script[i];
      if (t.role === "you") {
        cursorRef.current = i;
        setThinking(null);
        return;
      }
      setThinking(t.role === "rep" ? "rep" : "coach");
      setTimeout(() => {
        pushTurn(t);
        setThinking(null);
        i += 1;
        cursorRef.current = i;
        if (i >= script.length) setDone(true);
        else setTimeout(reveal, t.role === "rep" ? 500 : 700);
      }, t.role === "rep" ? 1400 : 1100);
    };
    reveal();
  }, []);

  const pendingYou = () => {
    const s = scriptRef.current;
    return cursorRef.current < s.length && s[cursorRef.current].role === "you"
      ? s[cursorRef.current]
      : null;
  };

  /* ── live path (keys present) ── */
  const liveAdvance = async (youTurn: DebateTurn) => {
    setBusy(true);
    pushTurn(youTurn);
    setThinking("rep");
    try {
      const repRes = await fetch("/api/rep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: session.analysis, transcript: turnsRef.current }),
      });
      if (!repRes.ok) throw new Error("rep-unavailable");
      const rep = await repRes.json();
      const repTurn: DebateTurn = { role: "rep", text: rep.text, duration: rep.duration };
      pushTurn(repTurn);
      if (rep.audio) playB64Mp3(rep.audio);

      const userCount = turnsRef.current.filter((t) => t.role === "you").length;
      setThinking("coach");
      const coachRes = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: session.analysis, transcript: turnsRef.current }),
      });
      if (coachRes.ok) {
        const c = await coachRes.json();
        pushTurn({ role: "coach", text: c.text, label: c.label, clause: c.clause });
      }
      if (userCount >= LIVE_MAX_USER_TURNS) setDone(true);
    } catch {
      setNotice("The live rep isn't reachable right now, so the guided script is taking over.");
      scriptRef.current = buildTemplateDebate(session.analysis!);
      cursorRef.current = turnsRef.current.length > 0 ? 3 : 0;
      revealNextCoach(cursorRef.current);
    } finally {
      setThinking((t) => (t === "rep" || t === "coach" ? null : t));
      setBusy(false);
    }
  };

  /* ── microphone (live push to talk) ── */
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.start();
      recRef.current = mr;
    } catch {
      setNotice("Microphone blocked. Chat mode works just as well.");
      setHolding(false);
    }
  };

  const stopRecording = (): Promise<Blob | null> =>
    new Promise((resolve) => {
      const mr = recRef.current;
      if (!mr) return resolve(null);
      mr.onstop = () => {
        mr.stream.getTracks().forEach((t) => t.stop());
        resolve(new Blob(chunksRef.current, { type: mr.mimeType || "audio/webm" }));
      };
      mr.stop();
      recRef.current = null;
    });

  /* ── boot ── */
  useEffect(() => {
    if (!hydrated) return;
    if (!session.analysis) {
      router.replace("/start");
      return;
    }
    startRef.current = Date.now();
    update({ startedAt: Date.now() });

    if (session.transcript.length > 0) {
      turnsRef.current = session.transcript;
      setTurns(session.transcript);
      cursorRef.current = session.transcript.length;
      if (!live && session.transcript.length >= scriptRef.current.length) setDone(true);
      return;
    }

    if (live) {
      pushTurn({
        role: "coach",
        label: "Suggested opening",
        text: session.analysis.suggestedOpening,
        clause: session.analysis.leverage[0]?.source,
      });
    } else {
      scriptRef.current = sample ? sample.debate : buildTemplateDebate(session.analysis);
      revealNextCoach(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  useEffect(() => {
    if (turns.length) update({ transcript: turns });
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns, thinking]);

  useEffect(() => {
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  /* ── input handlers ── */
  const canSpeak = !done && !busy && (live || !!pendingYou());

  const onHoldStart = () => {
    if (!canSpeak) return;
    heldAt.current = Date.now();
    setHolding(true);
    if (live) startRecording();
  };

  const onRelease = async () => {
    if (!holding) return;
    setHolding(false);
    const heldMs = Date.now() - heldAt.current;

    if (live) {
      const blob = await stopRecording();
      if (!blob || heldMs < 350) return;
      setBusy(true);
      setThinking("rep");
      const form = new FormData();
      form.append("audio", blob, "note.webm");
      form.append("language", language);
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      if (!res.ok) {
        setBusy(false);
        setThinking(null);
        setNotice("Voice input arrives with your ElevenLabs key. Chat works right now.");
        return;
      }
      const d = await res.json();
      if (!d.text?.trim()) {
        setBusy(false);
        setThinking(null);
        return;
      }
      await liveAdvance({
        role: "you",
        text: d.text,
        original: d.original || undefined,
        lang: d.lang,
        duration: `0:${String(Math.min(59, Math.max(3, Math.round(heldMs / 1000)))).padStart(2, "0")}`,
      });
      return;
    }

    if (heldMs < 350) return;
    const scripted = pendingYou();
    if (!scripted) return;
    setBusy(true);
    pushTurn({ ...scripted });
    cursorRef.current += 1;
    setTimeout(() => {
      revealNextCoach(cursorRef.current);
      setBusy(false);
    }, 350);
  };

  const onChatSend = () => {
    if (!canSpeak) return;
    if (live) {
      const text = chatText.trim();
      if (!text) return;
      setChatText("");
      liveAdvance({ role: "you", text, typed: true });
      return;
    }
    const scripted = pendingYou();
    if (!scripted) return;
    const text = chatText.trim() || scripted.text;
    setChatText("");
    setBusy(true);
    pushTurn({ role: "you", text, typed: true });
    cursorRef.current += 1;
    setTimeout(() => {
      revealNextCoach(cursorRef.current);
      setBusy(false);
    }, 350);
  };

  const endCall = () => {
    const outcome = sample ? sample.outcome : buildTemplateOutcome(session.analysis!);
    update({ outcome, endedAt: Date.now(), transcript: turnsRef.current });
    router.push("/result");
  };

  if (!hydrated || !session.analysis) return null;

  const a = session.analysis;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  return (
    <div className="container" style={{ padding: "22px 20px 40px" }}>
      <div className="debate-shell">
        <div className="debate-room">
          <div className="debate-head">
            <div>
              <div style={{ fontWeight: 700, fontSize: 16, color: "var(--ink)" }}>
                {a.insurer || session.insurer || "Your insurer"} · claims line
                {live && <span className="chip chip-clause" style={{ marginLeft: 8 }}>● live</span>}
              </div>
              <div style={{ fontSize: 12, color: "var(--text-dim)", marginTop: 2 }}>
                {a.claimRef ? `Claim ${a.claimRef} · ` : ""}
                {a.amount ? `${a.amount} on the table` : "In dispute"}
              </div>
            </div>
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <span className="rec-badge"><span className="rec-dot" />REC {mm}:{ss}</span>
              <button className="btn btn-ghost btn-sm" onClick={endCall}>
                End call {done ? "→ result" : ""}
              </button>
            </div>
          </div>

          <div className="feed" ref={feedRef}>
            {turns.map((t, i) => (
              <div key={i} className={`turn ${t.role}`}>
                {t.role === "coach" ? (
                  <div className="coach-card">
                    <span className="lbl"><span className="rdot coach" />{t.label || "Coach"}</span>
                    <p>{t.text}</p>
                    {t.clause && (
                      <div className="coach-actions">
                        <span className="chip chip-clause">⚖ {t.clause}</span>
                      </div>
                    )}
                  </div>
                ) : t.typed ? (
                  <>
                    <span className="turn-label">You · typed<span className="rdot you" /></span>
                    <div className="typed-bubble">{t.text}</div>
                  </>
                ) : (
                  <>
                    <span className="turn-label">
                      {t.role === "you" ? (
                        <>
                          You
                          {t.lang && t.lang !== "en"
                            ? ` · spoke ${appConfig.languages.find((l) => l.code === t.lang)?.label.split("·")[0].trim()}`
                            : ""}
                          <span className="rdot you" />
                        </>
                      ) : (
                        <><span className="rdot rep" />The rep · transcribed</>
                      )}
                    </span>
                    <div className="voicenote">
                      <button
                        className="vn-play"
                        aria-label="Play"
                        onClick={() =>
                          t.role === "you" ? speakAsUser(t) : speakLocal(t.text, "rep")
                        }
                      >
                        ▶
                      </button>
                      <span className="vn-wave">
                        {waveHeights(i + 7).map((h, j) => (
                          <i key={j} style={{ height: h }} />
                        ))}
                      </span>
                      <span className="vn-dur">{t.duration || "0:12"}</span>
                    </div>
                    <div className="transcript">
                      {t.original ? (
                        <>
                          <span className="orig">“{t.original}”</span>
                          <span className="translated">⤷ sent as: “{t.text}”</span>
                        </>
                      ) : (
                        <>“{t.text}”</>
                      )}
                    </div>
                  </>
                )}
              </div>
            ))}

            {thinking && (
              <div className={`turn ${thinking}`}>
                <span className="turn-label">
                  {thinking === "rep"
                    ? <><span className="rdot rep" />the rep is speaking…</>
                    : <><span className="rdot coach" />your coach is reading the exchange…</>}
                </span>
                <div className="thinking"><i /><i /><i /></div>
              </div>
            )}

            {done && (
              <div className="coach-card" style={{ textAlign: "center" }}>
                <p style={{ fontWeight: 600 }}>
                  That's everything you came for. End the call to see your
                  result, the full recording, and your appeal letter.
                </p>
                <div className="coach-actions" style={{ justifyContent: "center" }}>
                  <button className="btn btn-amber btn-sm" onClick={endCall}>End call → result</button>
                </div>
              </div>
            )}
          </div>

          {notice && (
            <div style={{ padding: "8px 18px", fontSize: 12.5, color: "var(--amber-deep)", background: "var(--amber-soft)", borderTop: "1px solid var(--paper-line)" }}>
              {notice}
            </div>
          )}

          <div className="ptt-bar">
            <div className="mode-toggle" role="tablist" aria-label="How you want to run the call">
              <button className={mode === "talk" ? "on" : ""} onClick={() => setMode("talk")}>🎙 Talk</button>
              <button className={mode === "chat" ? "on" : ""} onClick={() => setMode("chat")}>⌨ Chat</button>
            </div>

            {mode === "talk" ? (
              <>
                <span className="lang-pill">{langLabel} → English</span>
                {holding ? (
                  <span className="live-wave" style={{ flex: 1 }}>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />
                    ))}
                  </span>
                ) : (
                  <span className="ptt-hint">
                    {done
                      ? "You've made your case. End the call."
                      : <><strong>Hold to talk.</strong> Your coach's point above is your ammunition. Say it your way.</>}
                  </span>
                )}
                <button
                  className={`ptt-btn ${holding ? "holding" : ""}`}
                  disabled={!canSpeak}
                  aria-label="Hold to talk"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onHoldStart();
                  }}
                  onPointerUp={onRelease}
                  onPointerLeave={() => holding && onRelease()}
                  onKeyDown={(e) => {
                    if ((e.key === " " || e.key === "Enter") && !holding) {
                      e.preventDefault();
                      onHoldStart();
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === " " || e.key === "Enter") onRelease();
                  }}
                >
                  🎙
                </button>
              </>
            ) : (
              <div className="chat-input">
                <input
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && onChatSend()}
                  placeholder={
                    !canSpeak
                      ? "You've made your case"
                      : live
                        ? "Type your point to the rep…"
                        : "Type your point, or just send your coach's suggestion"
                  }
                  disabled={!canSpeak}
                />
                <button className="btn btn-primary btn-sm" onClick={onChatSend} disabled={!canSpeak}>
                  Send
                </button>
              </div>
            )}
          </div>
        </div>

        <aside className="side-panel">
          <h4>Your evidence, at hand</h4>
          {a.leverage.map((l, i) => (
            <div key={i} className={`side-clause ${l.strength === "strongest" ? "hot" : ""}`}>
              <span className="src">{l.source}</span>
              {l.quote ? `“${l.quote}”` : l.title}
            </div>
          ))}
          <div className="side-clause">
            <span className="src">Backstop</span>
            The Financial Ombudsman review is free, and insurers know it.
          </div>
        </aside>
      </div>
    </div>
  );
}
