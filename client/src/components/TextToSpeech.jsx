import { useState, useEffect, useRef, useCallback } from "react";
import { Volume2, Play, Pause, Square, Gauge, X, ChevronUp, ChevronDown } from "lucide-react";

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

export default function TextToSpeech({ isOpen, onToggle, pageText }) {
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [voices, setVoices] = useState([]);
  const [selectedVoice, setSelectedVoice] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [currentSentence, setCurrentSentence] = useState(-1);
  const [sentenceCount, setSentenceCount] = useState(0);
  const speedRef = useRef(speed);
  const voiceRef = useRef(selectedVoice);
  const playingRef = useRef(false);
  const indexRef = useRef(0);
  const sentencesRef = useRef([]);
  const resumeTimerRef = useRef(null);

  speedRef.current = speed;
  voiceRef.current = selectedVoice;

  useEffect(() => {
    const loadVoices = () => {
      const available = window.speechSynthesis?.getVoices() || [];
      setVoices(available);
      if (available.length > 0 && !selectedVoice) {
        const def = available.find((v) => v.default) || available[0];
        setSelectedVoice(def.name);
      }
    };
    loadVoices();
    window.speechSynthesis?.addEventListener("voiceschanged", loadVoices);
    return () => window.speechSynthesis?.removeEventListener("voiceschanged", loadVoices);
  }, []);

  const stopAll = useCallback(() => {
    playingRef.current = false;
    window.speechSynthesis?.cancel();
    clearInterval(resumeTimerRef.current);
    resumeTimerRef.current = null;
    setPlaying(false);
    setPaused(false);
    setCurrentSentence(-1);
  }, []);

  useEffect(() => {
    return () => {
      playingRef.current = false;
      window.speechSynthesis?.cancel();
      clearInterval(resumeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (playing || paused) stopAll();
  }, [pageText]);

  const handleClose = useCallback(() => {
    stopAll();
    onToggle();
  }, [stopAll, onToggle]);

  const handlePlay = useCallback(() => {
    const synth = window.speechSynthesis;
    if (!synth) return;

    if (paused) {
      synth.resume();
      setPaused(false);
      setPlaying(true);
      playingRef.current = true;
      resumeTimerRef.current = setInterval(() => { if (playingRef.current) { synth.pause(); synth.resume(); } }, 10000);
      return;
    }

    synth.cancel();
    const sentences = (pageText || "").split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => s.length > 0);
    sentencesRef.current = sentences;
    setSentenceCount(sentences.length);
    if (sentences.length === 0) return;

    indexRef.current = 0;
    playingRef.current = true;
    setPlaying(true);
    setPaused(false);

    resumeTimerRef.current = setInterval(() => {
      if (playingRef.current && synth.speaking && !synth.paused) {
        synth.pause();
        synth.resume();
      }
    }, 10000);

    const speakNext = () => {
      if (!playingRef.current || indexRef.current >= sentences.length) {
        stopAll();
        return;
      }
      const utterance = new SpeechSynthesisUtterance(sentences[indexRef.current]);
      utterance.rate = speedRef.current;
      const voice = voices.find((v) => v.name === voiceRef.current);
      if (voice) utterance.voice = voice;

      setCurrentSentence(indexRef.current);

      utterance.onend = () => {
        indexRef.current++;
        speakNext();
      };
      utterance.onerror = (e) => {
        if (e.error !== "canceled") {
          indexRef.current++;
          speakNext();
        }
      };
      synth.speak(utterance);
    };
    speakNext();
  }, [pageText, voices, paused, stopAll]);

  const handlePause = useCallback(() => {
    playingRef.current = false;
    window.speechSynthesis?.pause();
    clearInterval(resumeTimerRef.current);
    setPaused(true);
    setPlaying(false);
  }, []);

  const handleStop = useCallback(() => { stopAll(); }, [stopAll]);

  if (!isOpen) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[100] w-64 rounded-xl border theme-border-strong theme-surface shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-1.5 border-b theme-border">
        <div className="flex items-center gap-2">
          <Volume2 className="h-3.5 w-3.5 text-blue-400" />
          <span className="text-[11px] font-medium theme-text">Text to Speech</span>
          {playing && <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />}
          {paused && <span className="h-2 w-2 rounded-full bg-yellow-500" />}
        </div>
        <div className="flex items-center gap-0.5">
          <button onClick={() => setExpanded((e) => !e)} className="rounded p-1 theme-text-muted hover:theme-text">
            {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
          </button>
          <button onClick={handleClose} className="rounded p-1 theme-text-muted hover:theme-text" title="Close & Stop">
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-2 px-3 py-2">
        {playing ? (
          <button onClick={handlePause} className="rounded-full bg-blue-600 p-2 text-white hover:bg-blue-500" title="Pause">
            <Pause className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button onClick={handlePlay} disabled={!pageText} className="rounded-full bg-blue-600 p-2 text-white hover:bg-blue-500 disabled:opacity-40" title={paused ? "Resume" : "Play"}>
            <Play className="h-3.5 w-3.5" />
          </button>
        )}
        <button onClick={handleStop} disabled={!playing && !paused} className="rounded-full theme-surface-2 p-2 theme-text-2 hover:theme-text disabled:opacity-40" title="Stop">
          <Square className="h-3.5 w-3.5" />
        </button>
        <div className="flex items-center gap-1 ml-1">
          <Gauge className="h-3 w-3 theme-text-muted" />
          <select value={speed} onChange={(e) => setSpeed(parseFloat(e.target.value))} className="bg-transparent text-[11px] theme-text outline-none cursor-pointer">
            {SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}
          </select>
        </div>
      </div>

      {/* Progress */}
      {(playing || paused) && sentenceCount > 0 && (
        <div className="px-3 pb-2">
          <div className="flex items-center gap-1.5">
            <div className="flex-1 h-1 rounded-full theme-surface-2 overflow-hidden">
              <div className="h-full bg-blue-500 rounded-full transition-all duration-300" style={{ width: `${((currentSentence + 1) / sentenceCount) * 100}%` }} />
            </div>
            <span className="text-[9px] theme-text-muted shrink-0">{currentSentence + 1}/{sentenceCount}</span>
          </div>
        </div>
      )}

      {/* Expanded */}
      {expanded && (
        <div className="border-t theme-border px-3 py-2 space-y-2">
          <div>
            <label className="text-[9px] theme-text-muted uppercase tracking-wider">Voice</label>
            <select value={selectedVoice} onChange={(e) => setSelectedVoice(e.target.value)} className="mt-0.5 w-full rounded border theme-border theme-surface-2 px-2 py-1 text-[11px] theme-text outline-none">
              {voices.map((v) => <option key={v.name} value={v.name}>{v.name} ({v.lang})</option>)}
            </select>
          </div>
          {currentSentence >= 0 && sentencesRef.current[currentSentence] && (
            <div>
              <label className="text-[9px] theme-text-muted uppercase tracking-wider">Now Reading</label>
              <p className="mt-0.5 text-[11px] theme-text leading-relaxed bg-blue-500/10 rounded px-2 py-1.5 max-h-16 overflow-y-auto">
                {sentencesRef.current[currentSentence]}
              </p>
            </div>
          )}
          {!pageText && <p className="text-[10px] theme-text-muted italic">No text on this page.</p>}
        </div>
      )}
    </div>
  );
}
