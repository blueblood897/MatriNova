import { useState } from "react";
import { Link } from "react-router-dom";
import {
  CheckCircle2,
  AlertTriangle,
  BookHeart,
  Save,
  RotateCcw,
} from "lucide-react";
import type { Screening } from "../../types";
import { useOfflineStore } from "../../hooks/useOfflineStore";
import { Listen, ErrorBox } from "../layout/UI";
import { anemiaThreshold } from "../../services/clinical";
export function ResultView({
  result,
  onReset,
}: {
  result: Screening;
  onReset: () => void;
}) {
  const store = useOfflineStore(),
    [saved, setSaved] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <div className="result-view">
      {result.demo && (
        <div className="demo-result-label">নমুনা রিপোর্ট · বাস্তব পরিমাপ নয়</div>
      )}
      <div className={`result-hero ${result.severity}`}>
        {result.severity === "green" ? (
          <CheckCircle2 size={36} />
        ) : (
          <AlertTriangle size={36} />
        )}
        <span>
          {result.severity === "red"
            ? "জরুরি মূল্যায়ন"
            : result.severity === "yellow"
              ? "স্বাস্থ্যকেন্দ্রে পরীক্ষা করুন"
              : "নিয়মিত যত্ন চালিয়ে যান"}
        </span>
        <strong className="numeric">{result.value}</strong>
        <h2>{result.summary}</h2>
      </div>
      {result.module === "anemia" && (
        <div className="severity-scale">
          <div>
            <span>&lt;{store.active.weeks ? 7 : 8}.0</span>
            <span>&lt;{anemiaThreshold(store.active.weeks).toFixed(1)}</span>
            <span>≥{anemiaThreshold(store.active.weeks).toFixed(1)}</span>
          </div>
          <div className="scale-track">
            <i className={result.severity === "red" ? "active" : ""} />
            <i className={result.severity === "yellow" ? "active" : ""} />
            <i className={result.severity === "green" ? "active" : ""} />
          </div>
          <div>
            <span className={result.severity === "red" ? "active-label" : ""}>
              জরুরি
            </span>
            <span
              className={result.severity === "yellow" ? "active-label" : ""}
            >
              রক্তস্বল্পতা
            </span>
            <span className={result.severity === "green" ? "active-label" : ""}>
              স্বাভাবিক
            </span>
          </div>
        </div>
      )}
      {result.module === "breathing" && (
        <div className="clinical-metrics">
          {[
            ["শ্বাসের হার", `${result.metrics.rr} BPM`],
            ["বয়সভিত্তিক সীমা", `≥${result.metrics.threshold} BPM`],
            [
              "বুক দেবে যাওয়া",
              `${result.metrics.indrawing} · ${result.metrics.phase}°`,
            ],
            ["অ্যাপনিয়া (>১৫ সে.)", String(result.metrics.apnea)],
            ["শ্বাস নেওয়া : ছাড়া", String(result.metrics.ie)],
          ].map(([a, b]) => (
            <div key={a}>
              <span>{a}</span>
              <strong>{b}</strong>
            </div>
          ))}
        </div>
      )}
      {result.module === "diabetes" && (
        <div className="info-box">
          <strong>এটি রক্তে গ্লুকোজ বা HbA1c পরিমাপ নয়।</strong>
          <p>
            কমিউনিটি স্ক্রিনিংয়ের ঝুঁকির সংকেত মাত্র; রোগ নির্ণয় নয়। মাঝারি / উচ্চ
            ঝুঁকিতে HbA1c / OGTT পরীক্ষায় নিশ্চিত করুন।
          </p>
          <p className="numeric">
            Pulse summary: {result.metrics.pulse} · HR {result.metrics.hr} BPM ·
            RMSSD {result.metrics.hrv} ms
          </p>
        </div>
      )}
      <div className="action-card">
        <h3>পরবর্তী করণীয়</h3>
        <p>{result.action}</p>
        {result.labs.length > 0 && (
          <div className="lab-tags">
            {result.labs.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
        )}
        <Listen
          full
          text={`${result.demo ? "এটি ডেমো রিপোর্ট, চিকিৎসার জন্য নয়। " : ""}${result.summary}। ${result.action}`}
        />
      </div>
      <ErrorBox>{error}</ErrorBox>
      {saved ? (
        <Link className="button full" to="/passport">
          <BookHeart size={18} />
          পাসপোর্টে রিপোর্ট দেখুন
        </Link>
      ) : (
        <button
          type="button"
          className="button full"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              await store.save(result);
              setSaved(true);
            } catch {
              setError("সংরক্ষণ ব্যর্থ। আবার চেষ্টা করুন।");
            } finally {
              setBusy(false);
            }
          }}
        >
          <Save size={18} />
          {busy ? "সংরক্ষণ হচ্ছে…" : "রিপোর্ট ফোনে সংরক্ষণ করুন"}
        </button>
      )}
      <button type="button" className="button subtle full" onClick={onReset}>
        <RotateCcw size={16} />
        নতুন পরীক্ষা
      </button>
      <p className="small-note">
        ফোনের স্ক্রিনিং ক্লিনিক্যাল পরীক্ষার বিকল্প নয়। অসুস্থতা থাকলে স্বাস্থ্যকর্মীর
        সাহায্য নিন।
      </p>
    </div>
  );
}
