"use client";

import { useEffect, useState } from "react";
import { Cpu, LoaderCircle, Power } from "lucide-react";
import { Chess } from "chess.js";

type EngineResult = { score: number | null; mate: number | null; depth: number; bestMove: string | null };

function formatScore(result: EngineResult) {
  if (result.mate !== null) return `M${Math.abs(result.mate)}`;
  if (result.score === null) return "—";
  return `${result.score >= 0 ? "+" : ""}${result.score.toFixed(1)}`;
}

function barPercent(result: EngineResult) {
  if (result.mate !== null) return result.mate > 0 ? 100 : 0;
  if (result.score === null) return 50;
  return Math.max(4, Math.min(96, 50 + 50 * (2 / (1 + Math.exp(-result.score / 1.8)) - 1)));
}

function formatBestMove(fen: string, uci: string | null) {
  if (!uci || uci.length < 4) return null;
  try {
    const chess = new Chess(fen);
    const move = chess.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: uci[4]?.toLowerCase() as "q" | "r" | "b" | "n" | undefined,
    });
    return move?.san ?? uci;
  } catch {
    return uci;
  }
}

export function EngineAnalysis({ fen, orientation }: { fen: string; orientation: "white" | "black" }) {
  const [enabled, setEnabled] = useState(false);
  const [result, setResult] = useState<EngineResult>({ score: null, mate: null, depth: 0, bestMove: null });
  const [thinking, setThinking] = useState(false);
  const [error, setError] = useState("");
  const bestMoveSan = formatBestMove(fen, result.bestMove);

  useEffect(() => {
    if (!enabled) return;
    const worker = new Worker("/stockfish-19-lite-single.js");
    let ready = false;
    setError("");
    setThinking(true);
    worker.onmessage = (event) => {
      const line = String(event.data);
      if (line === "readyok") {
        ready = true;
        worker.postMessage(`position fen ${fen}`);
        worker.postMessage("go depth 16");
      }
      const info = line.match(/info depth (\d+).*?score (cp|mate) (-?\d+)/);
      if (info) {
        const type = info[2];
        const raw = Number(info[3]);
        const whiteToMove = fen.split(" ")[1] === "w";
        setResult(current => ({ ...current, depth: Number(info[1]), score: type === "cp" ? (whiteToMove ? raw : -raw) / 100 : current.score, mate: type === "mate" ? (whiteToMove ? raw : -raw) : null }));
      }
      const best = line.match(/^bestmove\s+(\S+)/);
      if (best) { setResult(current => ({ ...current, bestMove: best[1] })); setThinking(false); }
    };
    worker.onerror = () => { setError("Engine could not start in this browser."); setThinking(false); };
    worker.postMessage("uci");
    worker.postMessage("isready");
    return () => { if (ready) worker.postMessage("stop"); worker.terminate(); };
  }, [enabled, fen]);

  return <div className="engine-analysis" aria-label="Engine analysis">
    <button type="button" className={`engine-toggle ${enabled ? "is-on" : ""}`} onClick={() => setEnabled(current => !current)} aria-pressed={enabled}>
      {enabled ? <Power size={14} /> : <Cpu size={14} />} {enabled ? "Engine on" : "Analyze position"}
    </button>
    {enabled && <div className="engine-readout">
      <div className={`engine-eval-wrap ${orientation === "black" ? "is-black" : ""}`}><div className="engine-eval-fill" style={{ height: `${orientation === "white" ? barPercent(result) : 100 - barPercent(result)}%` }} /><span className="engine-score">{thinking ? <LoaderCircle size={13} className="engine-spin" /> : formatScore(result)}</span></div>
      <div className="engine-copy"><strong>{thinking ? "…" : formatScore(result)}</strong><span>{bestMoveSan ? `Best ${bestMoveSan}` : `Depth ${result.depth || "—"}`}</span>{error && <span className="text-error">{error}</span>}</div>
    </div>}
  </div>;
}
