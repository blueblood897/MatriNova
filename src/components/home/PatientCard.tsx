import { useState } from "react";
import { ArrowLeftRight, Baby, Plus, Check, UserRound } from "lucide-react";
import { useOfflineStore } from "../../hooks/useOfflineStore";
import { Modal, En, ErrorBox } from "../layout/UI";
export function PatientCard() {
  const { active } = useOfflineStore();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="patient-card"
        onClick={() => setOpen(true)}
      >
        <div className="patient-avatar">
          <UserRound size={26} />
          <span>
            <Baby size={13} />
          </span>
        </div>
        <div className="patient-details">
          <div className="eyebrow">
            সক্রিয় মা ও শিশু <En>ACTIVE FAMILY</En>
          </div>
          <strong>{active.mother}</strong>
          <p>
            {active.age} বছর <i />{" "}
            {active.weeks ? `${active.weeks} সপ্তাহ গর্ভবতী` : "গর্ভবতী নন"}
          </p>
          <div className="baby-line">
            <Baby size={14} />
            {active.baby} <span>• {active.babyMonths} মাস</span>
          </div>
        </div>
        <ArrowLeftRight size={17} className="switch-patient" />
      </button>
      {open && (
        <Modal title="মা ও শিশু নির্বাচন" onClose={() => setOpen(false)}>
          <PatientManager onSelect={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}
export function PatientManager({ onSelect }: { onSelect?: () => void }) {
  const store = useOfflineStore();
  const [adding, setAdding] = useState(false),
    [error, setError] = useState(""),
    [saving, setSaving] = useState(false);
  return (
    <>
      <div className="patient-list">
        {store.patients.map((p) => (
          <button
            type="button"
            key={p.id}
            className={`patient-option ${store.active.id === p.id ? "selected" : ""}`}
            onClick={() => {
              store.selectPatient(p.id);
              onSelect?.();
            }}
          >
            <UserRound />
            <span>
              <strong>{p.mother}</strong>
              <small>
                {p.baby} • {p.babyMonths} মাস
              </small>
            </span>
            {store.active.id === p.id && <Check size={18} />}
          </button>
        ))}
      </div>
      {!adding ? (
        <button
          type="button"
          className="button secondary full"
          onClick={() => setAdding(true)}
        >
          <Plus size={18} />
          নতুন মা ও শিশু যোগ করুন
        </button>
      ) : (
        <form
          className="form-stack clinical-form"
          onSubmit={async (e) => {
            e.preventDefault();
            setError("");
            const data = new FormData(e.currentTarget);
            const mother = String(data.get("mother") || "").trim();
            const baby = String(data.get("baby") || "").trim();
            const age = Number(data.get("age"));
            const weeks = Number(data.get("weeks"));
            const babyMonths = Number(data.get("months"));
            if (!mother || !baby) {
              setError("মা এবং শিশুর নাম লিখুন।");
              return;
            }
            if (
              Number.isNaN(age) ||
              age < 10 ||
              age > 65 ||
              Number.isNaN(weeks) ||
              weeks < 0 ||
              weeks > 42 ||
              Number.isNaN(babyMonths) ||
              babyMonths < 0 ||
              babyMonths > 59
            ) {
              setError("বয়স ও সপ্তাহ সঠিক সীমার মধ্যে দিন।");
              return;
            }
            setSaving(true);
            try {
              await store.addPatient({
                id: crypto.randomUUID(),
                mother,
                baby,
                age,
                weeks,
                babyMonths,
                createdAt: new Date().toISOString(),
              });
              setAdding(false);
              onSelect?.();
            } catch {
              setError("সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।");
            } finally {
              setSaving(false);
            }
          }}
        >
          <label>
            মায়ের নাম
            <input name="mother" required maxLength={100} pattern=".*\S.*" />
          </label>
          <div className="form-grid">
            <label>
              বয়স (বছর)
              <input
                name="age"
                type="number"
                min="10"
                max="65"
                defaultValue="28"
                required
              />
            </label>
            <label>
              গর্ভকাল (সপ্তাহ)
              <input
                name="weeks"
                type="number"
                min="0"
                max="42"
                defaultValue="0"
                required
              />
            </label>
          </div>
          <label>
            শিশুর নাম
            <input name="baby" required maxLength={100} pattern=".*\S.*" />
          </label>
          <label>
            শিশুর বয়স (মাস)
            <input
              name="months"
              type="number"
              min="0"
              max="59"
              defaultValue="4"
              required
            />
          </label>
          <ErrorBox>{error}</ErrorBox>
          <button type="submit" className="button full" disabled={saving}>
            {saving ? "সংরক্ষণ হচ্ছে…" : "ফোনে সংরক্ষণ করুন"}
          </button>
          <button
            type="button"
            className="button subtle full"
            onClick={() => {
              setAdding(false);
              setError("");
            }}
          >
            বাতিল করুন
          </button>
        </form>
      )}
    </>
  );
}
