"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSession } from "@/lib/store";
import { getSample, sampleCases } from "@/lib/samples";
import { buildTemplateDebate, buildTemplateOutcome } from "@/lib/templateDebate";
import { DebateTurn } from "@/lib/types";
import { getActiveVoice, getActiveVoiceId, listVoices, setActiveVoice, SavedVoice } from "@/lib/voices";
import { appConfig } from "@/config/app.config";
import { openCase, saveCase } from "@/lib/caseClient";

const MAX_YOU_TURNS = 6;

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

export default function CallPage() {
  const router = useRouter();
  const { session, update, hydrated } = useSession();

  const [turns, setTurns] = useState<DebateTurn[]>([]);
  const [holding, setHolding] = useState(false);
  const [thinking, setThinking] = useState<"rep" | "coach" | null>(null);
  const [mode, setMode] = useState<"talk" | "chat">("talk");
  const [side, setSide] = useState<"agent" | "me">("agent");
  const [chatText, setChatText] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [voiceList, setVoiceList] = useState<SavedVoice[]>([]);
  const [voiceId, setVoiceId] = useState("default");

  const scriptRef = useRef<DebateTurn[]>([]);
  const cursorRef = useRef(0);
  const turnsRef = useRef<DebateTurn[]>([]);
  const sideRef = useRef(side);
  const feedRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<number>(0);
  const heldAt = useRef(0);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  sideRef.current = side;

  const sample = getSample(session.sampleId);
  const live = !sample && session.analysis?.mode === "live-llm";
  const language = session.language || "en";
  const langLabel =
    appConfig.languages.find((l) => l.code === language)?.label.split("·")[0].trim() || "English";

  /* ── one audio channel, silenceable at any moment ── */
  const playAudio = (src: string) => {
    try {
      audioRef.current?.pause();
      const el = new Audio(src);
      audioRef.current = el;
      el.play().catch(() => {});
    } catch {}
  };

  const stopEverything = () => {
    try {
      if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
    } catch {}
    try {
      recRef.current?.stream.getTracks().forEach((t) => t.stop());
    } catch {}
    recRef.current = null;
    setHolding(false);
    try {
      window.speechSynthesis.cancel();
    } catch {}
    try {
      audioRef.current?.pause();
      audioRef.current = null;
    } catch {}
  };

  const pushTurn = (t: DebateTurn) => {
    turnsRef.current = [...turnsRef.current, t];
    setTurns(turnsRef.current);
  };

  /** your side's lines, in the voice picked on the Voices tab */
  const speakAsAgent = async (turn: DebateTurn) => {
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
        playAudio(URL.createObjectURL(await r.blob()));
        return;
      }
    } catch {}
    speakLocal(spoken, "you");
  };

  /** the insurance agent's lines, in the ElevenLabs rep voice */
  const speakAsRep = async (text: string) => {
    try {
      const r = await fetch("/api/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, role: "rep" }),
      });
      if (r.ok) {
        playAudio(URL.createObjectURL(await r.blob()));
        return;
      }
    } catch {}
    speakLocal(text, "rep");
  };

  /* ── scripted engine: reveal turns until it's the given role's
     turn to be supplied by a human push ── */
  const playUntil = useCallback((stopRole: "rep" | "you") => {
    const script = scriptRef.current;
    setBusy(true);
    const step = () => {
      const i = cursorRef.current;
      if (i >= script.length) {
        setDone(true);
        setThinking(null);
        setBusy(false);
        return;
      }
      const t = script[i];
      if (t.role === stopRole) {
        setThinking(null);
        setBusy(false);
        return;
      }
      setThinking(t.role === "rep" ? "rep" : "coach");
      setTimeout(() => {
        if (t.role === "you") {
          pushTurn({ ...t, byAgent: true });
          speakAsAgent(t);
        } else {
          pushTurn(t);
          if (t.role === "rep") speakAsRep(t.text);
        }
        setThinking(null);
        cursorRef.current = i + 1;
        if (cursorRef.current >= script.length) {
          setDone(true);
          setBusy(false);
        } else {
          setTimeout(step, t.role === "coach" ? 700 : 1600);
        }
      }, t.role === "coach" ? 900 : 1100);
    };
    step();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pendingRole = () => {
    const s = scriptRef.current;
    return cursorRef.current < s.length ? s[cursorRef.current].role : null;
  };

  /* ── live engines ── */

  /** Agent side: the captured rep line goes in, your agent thinks
   *  out loud and speaks the comeback. */
  const agentRespond = async () => {
    setBusy(true);
    setThinking("coach");
    try {
      const coachRes = await fetch("/api/coach", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: session.analysis, transcript: turnsRef.current }),
      });
      if (coachRes.ok) {
        const c = await coachRes.json();
        pushTurn({ role: "coach", text: c.text, label: c.label, clause: c.clause });
      }
      const lineRes = await fetch("/api/agent-line", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: session.analysis, transcript: turnsRef.current, language }),
      });
      if (!lineRes.ok) throw new Error("agent-line");
      const d = await lineRes.json();
      const agentTurn: DebateTurn = {
        role: "you",
        text: d.text,
        original: d.original || undefined,
        lang: d.lang,
        duration: "0:12",
        byAgent: true,
      };
      pushTurn(agentTurn);
      speakAsAgent(agentTurn);
      if (turnsRef.current.filter((t) => t.role === "you").length >= MAX_YOU_TURNS) setDone(true);
    } catch {
      setNotice("The live agent isn't reachable right now, so the guided script is taking over.");
      scriptRef.current = buildTemplateDebate(session.analysis!);
      cursorRef.current = 0;
      playUntil("rep");
    } finally {
      setThinking(null);
      setBusy(false);
    }
  };

  /** Me side: your own words go in, the rep answers back, the coach
   *  hands you the next point. */
  const repRespond = async (youTurn: DebateTurn) => {
    setBusy(true);
    pushTurn(youTurn);
    setThinking("rep");
    try {
      const repRes = await fetch("/api/rep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ analysis: session.analysis, transcript: turnsRef.current }),
      });
      if (!repRes.ok) throw new Error("rep");
      const rep = await repRes.json();
      pushTurn({ role: "rep", text: rep.text, duration: rep.duration });
      if (rep.audio) playAudio(`data:audio/mpeg;base64,${rep.audio}`);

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
      if (turnsRef.current.filter((t) => t.role === "you").length >= MAX_YOU_TURNS) setDone(true);
    } catch {
      setNotice("The live rep isn't reachable right now, so the guided script is taking over.");
      scriptRef.current = buildTemplateDebate(session.analysis!);
      cursorRef.current = 0;
      playUntil("you");
    } finally {
      setThinking(null);
      setBusy(false);
    }
  };

  /* ── microphone ── */
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => chunksRef.current.push(e.data);
      mr.start();
      recRef.current = mr;
    } catch {
      setNotice("Microphone blocked. Use Chat mode instead.");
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

  /* ── boot: prepare the case, then wait for pick-up (the tap that
     unlocks audio in every browser) ── */
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;

    (async () => {
      let a = session.analysis;
      let sid = session.sampleId;

      if (!a) {
        const seed = !session.letterText;
        const demo = sampleCases[0];
        const letterText = seed ? demo.letterText : session.letterText;
        const insurer = seed ? demo.insurer : session.insurer;
        sid = seed ? demo.id : session.sampleId;
        try {
          const r = await fetch("/api/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ letterText, insurer, sampleId: sid }),
          });
          a = await r.json();
        } catch {
          return;
        }
        if (cancelled) return;
        const caseNumber =
          session.caseNumber ||
          (await openCase({
            letterText,
            insurer,
            language: seed ? "ml" : session.language,
            sampleId: sid || undefined,
            analysis: a!,
          }));
        update({
          letterText,
          insurer,
          sampleId: sid,
          language: seed ? "ml" : session.language,
          analysis: a,
          transcript: [],
          outcome: undefined,
          caseNumber,
        });
      }

      const smp = getSample(sid);
      if (!smp || session.analysis?.mode === "live-llm") {
        // live path builds turns on the fly
      }
      scriptRef.current = smp ? smp.debate : a ? buildTemplateDebate(a) : [];

      if (session.transcript.length > 0 && session.analysis) {
        turnsRef.current = session.transcript;
        setTurns(session.transcript);
        cursorRef.current = session.transcript.length;
        setPicked(true);
        startRef.current = Date.now();
      }
      setReady(true);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated]);

  /** the tap that starts the call and unlocks sound */
  const pickUp = async () => {
    setPicked(true);
    startRef.current = Date.now();
    update({ startedAt: Date.now() });

    if (live) {
      const a = session.analysis!;
      pushTurn({
        role: "coach",
        label: side === "agent" ? "Your agent's opening line" : "Say this to open",
        text: a.suggestedOpening,
        clause: a.leverage[0]?.source,
      });
      if (side === "agent") {
        setBusy(true);
        try {
          const r = await fetch("/api/agent-line", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ analysis: a, transcript: turnsRef.current, language }),
          });
          if (r.ok) {
            const d = await r.json();
            const opening: DebateTurn = {
              role: "you",
              text: d.text,
              original: d.original || undefined,
              lang: d.lang,
              duration: "0:12",
              byAgent: true,
            };
            pushTurn(opening);
            speakAsAgent(opening);
          }
        } catch {}
        setBusy(false);
      }
      return;
    }

    playUntil(side === "agent" ? "rep" : "you");
  };

  /* keep the scripted call coherent when the side toggle flips */
  useEffect(() => {
    if (!picked || live || busy || done) return;
    const next = pendingRole();
    if (side === "agent" && next === "you") playUntil("rep");
    if (side === "me" && next === "rep") playUntil("you");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [side]);

  useEffect(() => {
    if (turns.length) update({ transcript: turns });
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight, behavior: "smooth" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turns, thinking]);

  useEffect(() => {
    if (!picked) return;
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startRef.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, [picked]);

  // the voices saved on the Voices tab, pickable right here mid-call
  useEffect(() => {
    setVoiceList(listVoices());
    setVoiceId(getActiveVoiceId());
  }, []);

  useEffect(() => {
    return () => {
      try {
        if (recRef.current && recRef.current.state !== "inactive") recRef.current.stop();
      } catch {}
      try {
        recRef.current?.stream.getTracks().forEach((t) => t.stop());
      } catch {}
      recRef.current = null;
      try {
        window.speechSynthesis.cancel();
      } catch {}
      try {
        audioRef.current?.pause();
        audioRef.current = null;
      } catch {}
    };
  }, []);

  /* ── input handlers: what the push supplies depends on the side ── */
  const expectedRole = side === "agent" ? "rep" : "you";
  const canCapture = picked && !done && !busy && (live || pendingRole() === expectedRole);

  const onHoldStart = () => {
    if (!canCapture) return;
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
      setThinking(side === "agent" ? "rep" : "coach");
      const form = new FormData();
      form.append("audio", blob, "note.webm");
      form.append("language", side === "agent" ? "en" : language);
      const res = await fetch("/api/transcribe", { method: "POST", body: form });
      setThinking(null);
      if (!res.ok) {
        setBusy(false);
        setNotice("Couldn't hear that. Check the ElevenLabs key, or use Chat mode.");
        return;
      }
      const d = await res.json();
      if (!d.text?.trim()) {
        setBusy(false);
        return;
      }
      const dur = `0:${String(Math.min(59, Math.max(3, Math.round(heldMs / 1000)))).padStart(2, "0")}`;
      if (side === "agent") {
        pushTurn({ role: "rep", text: d.text, duration: dur });
        await agentRespond();
      } else {
        setBusy(false);
        await repRespond({
          role: "you",
          text: d.text,
          original: d.original || undefined,
          lang: d.lang,
          duration: dur,
          byAgent: false,
        });
      }
      return;
    }

    if (heldMs < 350) return;
    if (pendingRole() !== expectedRole) return;
    const scripted = scriptRef.current[cursorRef.current];
    setBusy(true);
    if (side === "agent") {
      pushTurn({ ...scripted });
      speakAsRep(scripted.text);
      cursorRef.current += 1;
      setTimeout(() => playUntil("rep"), 1400);
    } else {
      pushTurn({ ...scripted, byAgent: false });
      cursorRef.current += 1;
      setTimeout(() => playUntil("you"), 500);
    }
  };

  const onChatSend = async () => {
    if (!canCapture) return;
    const text = chatText.trim();

    if (live) {
      if (!text) return;
      setChatText("");
      if (side === "agent") {
        pushTurn({ role: "rep", text, typed: true });
        await agentRespond();
      } else {
        await repRespond({ role: "you", text, typed: true, byAgent: false });
      }
      return;
    }

    if (pendingRole() !== expectedRole) return;
    const scripted = scriptRef.current[cursorRef.current];
    setChatText("");
    setBusy(true);
    if (side === "agent") {
      const repText = text || scripted.text;
      pushTurn({ role: "rep", text: repText, typed: !!text });
      speakAsRep(repText);
      cursorRef.current += 1;
      setTimeout(() => playUntil("rep"), 1400);
    } else {
      pushTurn({ role: "you", text: text || scripted.text, typed: !!text, byAgent: false });
      cursorRef.current += 1;
      setTimeout(() => playUntil("you"), 500);
    }
  };

  const endCall = () => {
    stopEverything();
    const outcome = sample ? sample.outcome : buildTemplateOutcome(session.analysis!);
    const endedAt = Date.now();
    update({ outcome, endedAt, transcript: turnsRef.current });
    // the whole conversation lands in the case database
    if (session.caseNumber) {
      saveCase(session.caseNumber, {
        transcript: turnsRef.current,
        outcome,
        startedAt: startRef.current || session.startedAt,
        endedAt,
        status: "closed",
      });
    }
    router.push("/result");
  };

  const downloadTranscript = () => {
    const who = (r: string, t?: DebateTurn) =>
      r === "you" ? (t?.byAgent ? "YOUR AGENT" : "YOU") : r === "rep" ? "INSURANCE AGENT" : "COACH";
    const lines = turnsRef.current.map((t) => {
      const orig = t.original ? `\n    (original) ${t.original}` : "";
      return `${who(t.role, t)}: ${t.text}${orig}`;
    });
    const blob = new Blob(
      [`RECOURSE LIVE TRANSCRIPT\n${new Date().toLocaleString()}\n\n${lines.join("\n\n")}\n`],
      { type: "text/plain" }
    );
    const url = URL.createObjectURL(blob);
    const el = document.createElement("a");
    el.href = url;
    el.download = "recourse-transcript.txt";
    el.click();
    URL.revokeObjectURL(url);
  };

  if (!hydrated || !session.analysis) return null;

  const a = session.analysis;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, "0");
  const ss = String(elapsed % 60).padStart(2, "0");

  const turnOwner: "them" | "yours" | "working" | "none" = done
    ? "none"
    : busy || thinking
      ? "working"
      : side === "agent"
        ? "them"
        : "yours";

  const bannerText =
    turnOwner === "them"
      ? "Their turn — hold the mic while the insurance agent speaks"
      : turnOwner === "yours"
        ? `Your turn — hold the mic and speak (${langLabel})`
        : side === "agent"
          ? "Your agent is listening and responding…"
          : "The insurance agent is answering…";

  return (
    <div className="container" style={{ padding: "40px 24px 60px" }}>
      <div className="debate-shell">
        <div className="debate-room" style={{ position: "relative" }}>
          <div className="debate-head">
            <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 15, color: "var(--ink)" }}>
              The debate
              {session.caseNumber && (
                <span className="chip chip-amber" style={{ marginLeft: 8 }}>{session.caseNumber}</span>
              )}
              {live && <span className="chip chip-clause" style={{ marginLeft: 8 }}>● live</span>}
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <button className="btn btn-ghost btn-sm" onClick={() => setShowTranscript((s) => !s)}>
                {showTranscript ? "Hide transcript" : "Transcript"}
              </button>
              <span className="rec-badge"><span className="rec-dot" />REC {mm}:{ss}</span>
              <button className="btn btn-ghost btn-sm" onClick={endCall}>End call →</button>
            </div>
          </div>

          {picked && !done && (
            <div
              style={{
                display: "flex", alignItems: "center", gap: 10, padding: "9px 20px",
                borderBottom: "1px solid var(--paper-line)",
                background: turnOwner === "working" ? "var(--amber-soft)" : turnOwner === "yours" ? "var(--sage-soft)" : "var(--clay-soft)",
                fontSize: 12.5, fontWeight: 700,
                color: turnOwner === "working" ? "var(--amber)" : turnOwner === "yours" ? "var(--sage)" : "var(--clay)",
              }}
            >
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "currentColor", animation: "blinkDot 1.4s ease-in-out infinite" }} />
              {bannerText}
            </div>
          )}

          <div className="feed" ref={feedRef}>
            {!picked && ready && (
              <div style={{ margin: "auto", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                <p style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 20, color: "var(--ink)" }}>
                  {a.insurer} · claims line
                </p>
                <p style={{ fontSize: 13.5, color: "var(--text-dim)", maxWidth: "38ch", lineHeight: 1.6 }}>
                  Pick up to start. Sound plays after this tap, and you can
                  switch who speaks for you at any time below.
                </p>
                <button className="btn btn-primary" onClick={pickUp}>📞 Pick up the call</button>
              </div>
            )}

            {turns.map((t, i) => (
              <div key={i} className={`turn ${t.role}`}>
                {t.role === "coach" ? (
                  <>
                    <span className="turn-label"><span className="rdot coach" />{t.label || "Your agent's tactic"}</span>
                    <div className="coach-card">
                      <p>{t.text}</p>
                    </div>
                  </>
                ) : t.typed ? (
                  <>
                    <span className="turn-label">
                      {t.role === "rep" ? <><span className="rdot rep" />Insurance agent · typed in</> : <>You · typed<span className="rdot you" /></>}
                    </span>
                    <div className="typed-bubble">{t.text}</div>
                  </>
                ) : (
                  <>
                    <span className="turn-label">
                      {t.role === "you" ? (
                        <>{t.byAgent ? "Your agent · spoke for you" : "You · spoke"}<span className="rdot you" /></>
                      ) : (
                        <><span className="rdot rep" />Insurance agent</>
                      )}
                    </span>
                    <div className="voicenote">
                      <button
                        className="vn-play"
                        aria-label="Play"
                        onClick={() => (t.role === "you" ? speakAsAgent(t) : speakAsRep(t.text))}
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
                          <span className="translated">⤷ said to the rep as: “{t.text}”</span>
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
              <div className={`turn ${thinking === "rep" ? "rep" : "coach"}`}>
                <span className="turn-label">
                  {thinking === "rep"
                    ? <><span className="rdot rep" />the insurance agent…</>
                    : <><span className="rdot coach" />your side is thinking…</>}
                </span>
                <div className="thinking"><i /><i /><i /></div>
              </div>
            )}

            {done && (
              <div className="coach-card" style={{ textAlign: "center" }}>
                <p style={{ fontWeight: 600 }}>
                  You got what you came for. End the call to see the result,
                  the full recording, and your appeal letter.
                </p>
                <div className="coach-actions" style={{ justifyContent: "center" }}>
                  <button className="btn btn-amber btn-sm" onClick={endCall}>End call → result</button>
                </div>
              </div>
            )}
          </div>

          {/* live transcript drawer */}
          {showTranscript && (
            <div
              style={{
                position: "absolute", top: 58, bottom: 76, left: 0, right: 0, zIndex: 5,
                background: "var(--paper-deep)", borderTop: "1px solid var(--paper-line)",
                display: "flex", flexDirection: "column",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 20px", borderBottom: "1px solid var(--paper-line)" }}>
                <span className="section-label" style={{ color: "var(--text-dim)" }}>Live transcript</span>
                <button className="btn btn-primary btn-sm" onClick={downloadTranscript}>⬇ Download</button>
              </div>
              <div style={{ flex: 1, overflowY: "auto", padding: "8px 20px" }}>
                {turns.length === 0 && (
                  <p style={{ fontSize: 13, color: "var(--text-faint)", padding: "14px 0" }}>Nothing said yet.</p>
                )}
                {turns.map((t, i) => (
                  <div key={i} className="tape-item">
                    <div className="tape-body">
                      <div
                        className="who"
                        style={{
                          color: t.role === "you" ? "var(--amber)" : t.role === "rep" ? "var(--clay)" : "var(--sage)",
                        }}
                      >
                        {t.role === "you" ? (t.byAgent ? "Your agent" : "You") : t.role === "rep" ? "Insurance agent" : "Coach"}
                      </div>
                      <p>
                        {t.original && <em style={{ color: "var(--text-faint)" }}>{t.original}<br /></em>}
                        {t.text}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {notice && (
            <div style={{ padding: "8px 18px", fontSize: 12.5, color: "var(--amber)", background: "var(--amber-soft)", borderTop: "1px solid var(--paper-line)" }}>
              {notice}
            </div>
          )}

          <div className="ptt-bar">
            <div className="mode-toggle" role="tablist" aria-label="Who speaks on your side">
              <button className={side === "agent" ? "on" : ""} onClick={() => setSide("agent")}>✦ Agent</button>
              <button className={side === "me" ? "on" : ""} onClick={() => setSide("me")}>Me</button>
            </div>
            <div className="mode-toggle" role="tablist" aria-label="Talk or type">
              <button className={mode === "talk" ? "on" : ""} onClick={() => setMode("talk")}>Talk</button>
              <button className={mode === "chat" ? "on" : ""} onClick={() => setMode("chat")}>Chat</button>
            </div>

            <select
              className="select"
              aria-label="Voice that speaks your lines"
              value={voiceId}
              onChange={(e) => {
                setActiveVoice(e.target.value);
                setVoiceId(e.target.value);
              }}
              style={{
                width: "auto", maxWidth: 150, flexShrink: 0,
                padding: "9px 12px", borderRadius: 999, fontSize: 12.5, fontWeight: 600,
              }}
            >
              {voiceList.map((v) => (
                <option key={v.id} value={v.id}>
                  🗣 {v.label}
                </option>
              ))}
            </select>

            {mode === "talk" ? (
              <>
                {holding ? (
                  <span className="live-wave" style={{ flex: 1 }}>
                    {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                      <i key={i} style={{ animationDelay: `${i * 0.09}s` }} />
                    ))}
                  </span>
                ) : (
                  <span className="ptt-hint" style={{ display: "block" }}>
                    {!picked
                      ? "Pick up the call to begin."
                      : done
                        ? "The debate is over. End the call."
                        : side === "agent"
                          ? "Hold while the insurance agent speaks. Your agent answers for you."
                          : `Hold and speak in ${langLabel}. The rep hears it in English.`}
                  </span>
                )}
                <button
                  className={`ptt-btn ${holding ? "holding" : ""}`}
                  disabled={!canCapture}
                  aria-label={side === "agent" ? "Hold while the insurance agent speaks" : "Hold to talk"}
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
                    !canCapture
                      ? picked
                        ? "Waiting…"
                        : "Pick up the call to begin"
                      : side === "agent"
                        ? "Type what the insurance agent said…"
                        : "Type your point…"
                  }
                  disabled={!canCapture}
                />
                <button className="btn btn-primary btn-sm" onClick={onChatSend} disabled={!canCapture}>
                  Send
                </button>
              </div>
            )}
          </div>
        </div>

        <aside className="side-panel">
          <h4>Evidence at hand</h4>
          {a.leverage.map((l, i) => (
            <div key={i} className={`side-clause ${l.strength === "strongest" ? "hot" : ""}`}>
              <span className="src">{l.source}</span>
              {l.quote ? `“${l.quote}”` : l.title}
            </div>
          ))}
          <button
            className="btn btn-sm"
            style={{ background: "var(--paper-chip)", color: "var(--ink)", marginTop: 6 }}
            onClick={endCall}
          >
            End call →
          </button>
        </aside>
      </div>
    </div>
  );
}
