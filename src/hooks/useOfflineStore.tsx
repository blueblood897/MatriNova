import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import {
  all,
  seedDatabase,
  putPatient,
  saveScreening,
} from "../services/offlineStore";
import type { Patient, Screening, QueueItem } from "../types";
function useStoreState() {
  const [patients, setPatients] = useState<Patient[]>([]),
    [screenings, setScreenings] = useState<Screening[]>([]),
    [pending, setPending] = useState(0),
    [error, setError] = useState(""),
    [ready, setReady] = useState(false);
  const [activeId, setActiveId] = useState(
    () => localStorage.getItem("matrinova-patient") || "fatema-ayesha",
  );
  const [bangla, setBangla] = useState(
    () => localStorage.getItem("matrinova-bangla") === "true",
  );
  const [demo, setDemo] = useState(() =>
    localStorage.getItem("matrinova-demo") !== null
      ? localStorage.getItem("matrinova-demo") === "true"
      : import.meta.env.VITE_DEMO_MODE !== "false",
  );
  const [online, setOnline] = useState(navigator.onLine);
  const refresh = useCallback(async () => {
    const [p, s, q] = await Promise.all([
      all<Patient>("patients"),
      all<Screening>("screenings"),
      all<QueueItem>("syncQueue"),
    ]);
    setPatients(p);
    setScreenings(s.sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    setPending(q.length);
  }, []);
  useEffect(() => {
    seedDatabase()
      .then(refresh)
      .then(() => setReady(true))
      .catch(() =>
        setError(
          "ফোনে তথ্য সংরক্ষণ করা যাচ্ছে না। ব্রাউজারের স্টোরেজ অনুমতি পরীক্ষা করুন।",
        ),
      );
    const on = () => setOnline(true),
      off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, [refresh]);
  const selectPatient = (id: string) => {
    setActiveId(id);
    localStorage.setItem("matrinova-patient", id);
  };
  return {
    patients,
    screenings,
    pending,
    ready,
    error,
    online,
    bangla,
    demo,
    active: patients.find((p) => p.id === activeId) || patients[0],
    selectPatient,
    setBangla: (v: boolean) => {
      setBangla(v);
      localStorage.setItem("matrinova-bangla", String(v));
    },
    setDemo: (v: boolean) => {
      setDemo(v);
      localStorage.setItem("matrinova-demo", String(v));
    },
    addPatient: async (p: Patient) => {
      await putPatient(p);
      await refresh();
      selectPatient(p.id);
    },
    save: async (s: Screening) => {
      await saveScreening(s);
      await refresh();
    },
  };
}
type Store = ReturnType<typeof useStoreState>;
const Context = createContext<Store | null>(null);
export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreState();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useOfflineStore() {
  const store = useContext(Context);
  if (!store) throw new Error("Missing StoreProvider");
  return store;
}
