import { useState } from "react";
import { FileHeart, ChevronDown } from "lucide-react";
import { useOfflineStore } from "../../hooks/useOfflineStore";
import { PageTitle, En } from "../layout/UI";
import { PatientCard } from "../home/PatientCard";
import { Timeline } from "./Timeline";
import { Referral } from "./Referral";
export function Passport() {
  const { screenings, active } = useOfflineStore(),
    [filter, setFilter] = useState("all"),
    [referral, setReferral] = useState(false);
  const records = screenings.filter((s) => s.patientId === active.id);
  return (
    <>
      <PageTitle
        title="স্বাস্থ্য পাসপোর্ট"
        english="One family. One health story."
      />
      <PatientCard />
      <div className="passport-summary">
        <FileHeart size={30} />
        <div>
          <strong>{records.length}টি সংরক্ষিত রিপোর্ট</strong>
          <En>Available offline, whenever you need them.</En>
        </div>
      </div>
      <button
        className="button secondary full"
        aria-expanded={referral}
        onClick={() => setReferral(!referral)}
      >
        ডিজিটাল রেফারেল স্লিপ <ChevronDown size={17} />
      </button>
      {referral && <Referral />}
      <div className="section-heading passport-timeline-title">
        <h2>পরীক্ষার ইতিহাস</h2>
        <select
          aria-label="পরীক্ষার ধরন"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">সব পরীক্ষা</option>
          <option value="anemia">অ্যানিমিয়া</option>
          <option value="diabetes">ডায়াবেটিস</option>
          <option value="breathing">শ্বাস-প্রশ্বাস</option>
        </select>
      </div>
      <Timeline
        records={records.filter((s) => filter === "all" || s.module === filter)}
      />
    </>
  );
}
