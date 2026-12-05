import { useState } from "react";
import { Phone, Printer, Share2, ShieldCheck } from "lucide-react";
import { useOfflineStore } from "../../hooks/useOfflineStore";
import { Listen, ErrorBox } from "../layout/UI";
export function Referral({ emergency = false }: { emergency?: boolean }) {
  const { active, screenings } = useOfflineStore();
  const [clinic, setClinic] = useState(
      () => localStorage.getItem("matrinova-clinic") || "",
    ),
    [message, setMessage] = useState("");
  const records = screenings.filter((s) => s.patientId === active?.id);
  const latest = records.filter(
    (r, i) => records.findIndex((s) => s.module === r.module) === i,
  );
  const level = emergency
    ? "red"
    : latest.some((r) => r.severity === "red")
      ? "red"
      : latest.some((r) => r.severity === "yellow")
        ? "yellow"
        : "green";
  const labs = [...new Set(latest.flatMap((r) => r.labs))];
  const text = `ম্যাট্রিনোভা রেফারেল সারাংশ\n${active?.mother} / ${active?.baby}\n${latest.map((r) => `${r.demo ? "[নমুনা] " : ""}${r.summary}: ${r.value}। ${r.action}`).join("\n")}\nপরীক্ষা: ${labs.join(", ") || "চিকিৎসকের মূল্যায়ন অনুযায়ী"}\nএটি রোগ নির্ণয় নয়।`;
  return (
    <div className={`referral-slip ${level}`}>
      <div className="referral-heading">
        <ShieldCheck size={28} />
        <div>
          <span>DIGITAL REFERRAL SLIP</span>
          <h2>{emergency ? "জরুরি স্বাস্থ্যসেবা" : "স্বাস্থ্যকেন্দ্রে রেফারেল"}</h2>
        </div>
      </div>
      <div className="referral-patient">
        <strong>{active?.mother || "রোগী"}</strong>
        <p>
          {active?.baby} · {active?.babyMonths} মাস
        </p>
        <span>{new Date().toLocaleDateString("bn-BD")}</span>
      </div>
      {latest.length ? (
        <>
          {latest.map((r) => (
            <div className="referral-record" key={r.id}>
              <strong>
                {r.summary} <span className="numeric">{r.value}</span>
              </strong>
              {r.demo && <small>ডেমো নমুনা · চিকিৎসার জন্য নয়</small>}
              <p>{r.action}</p>
              {r.waveform && (
                <img
                  className="waveform-snapshot"
                  src={r.waveform}
                  alt="সংরক্ষিত তরঙ্গ"
                />
              )}
            </div>
          ))}
          <div className="lab-tags">
            {labs.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </div>
        </>
      ) : (
        <p>এখনও কোনো রিপোর্ট নেই। জরুরি সাহায্যের জন্য রিপোর্টের অপেক্ষা করবেন না।</p>
      )}
      <Listen text={text} full />
      {emergency && (
        <>
          <p>গুরুতর শ্বাসকষ্ট, অচেতনতা বা জরুরি অবস্থায় সাহায্য নিন।</p>
          <a className="button danger full" href="tel:999">
            <Phone size={18} />
            ৯৯৯ · জরুরি সাহায্য
          </a>
          <label className="clinic-field">
            স্থানীয় স্বাস্থ্যকেন্দ্রের ফোন
            <input
              type="tel"
              placeholder="যেমন: 01XXXXXXXXX"
              value={clinic}
              onChange={(e) => {
                setClinic(e.target.value);
                localStorage.setItem("matrinova-clinic", e.target.value);
              }}
            />
          </label>
          {/^\+?[0-9 ()-]{6,20}$/.test(clinic) && (
            <a
              className="button secondary full"
              href={`tel:${clinic.replace(/[^+\d]/g, "")}`}
            >
              <Phone size={17} />
              স্বাস্থ্যকেন্দ্রে কল করুন
            </a>
          )}
        </>
      )}
      <div className="referral-actions">
        <button className="button secondary" onClick={() => window.print()}>
          <Printer size={16} />
          প্রিন্ট
        </button>
        <button
          className="button secondary"
          onClick={async () => {
            try {
              if (navigator.share)
                await navigator.share({ title: "MatriNova referral", text });
              else if (navigator.clipboard) {
                await navigator.clipboard.writeText(text);
                setMessage("সারাংশ কপি হয়েছে।");
              } else {
                const blob = new Blob([text], {
                    type: "text/plain;charset=utf-8",
                  }),
                  url = URL.createObjectURL(blob),
                  a = document.createElement("a");
                a.href = url;
                a.download = "matrinova-referral.txt";
                a.click();
                URL.revokeObjectURL(url);
                setMessage("সারাংশ ডাউনলোড হয়েছে।");
              }
            } catch (e) {
              if ((e as Error).name !== "AbortError")
                setMessage("শেয়ার করা যায়নি। প্রিন্ট ব্যবহার করুন।");
            }
          }}
        >
          <Share2 size={16} />
          শেয়ার
        </button>
      </div>
      <ErrorBox>{message}</ErrorBox>
    </div>
  );
}
