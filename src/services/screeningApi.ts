import type {
  AnalysisInput,
  EndpointConfig,
  Module,
  Screening,
  ScreeningService,
} from "../types";
import { anemiaSeverity, fastBreathingThreshold } from "./clinical";

const ENDPOINT_STORAGE_KEY = "matrinova-endpoints";

function getDefaultEndpoints(): EndpointConfig {
  return {
    baseUrl: (import.meta.env.VITE_API_BASE_URL || "").replace(/\/+$/, ""),
    anemia: "/api/anemia/analyze",
    diabetes: "/api/ppg/analyze",
    breathing: "/api/breathing/analyze",
  };
}

function normalizePath(path: string, fallback: string): string {
  const trimmed = path.trim();
  if (!trimmed) return fallback;
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

function sanitizeBaseUrl(url: string): string {
  const trimmed = url.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  throw new Error("সার্ভার URL অবশ্যই http:// বা https:// দিয়ে শুরু হতে হবে।");
}

function readStoredEndpoints(): EndpointConfig {
  const defaults = getDefaultEndpoints();
  try {
    const raw = localStorage.getItem(ENDPOINT_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<EndpointConfig>;
    return {
      baseUrl:
        typeof parsed.baseUrl === "string"
          ? parsed.baseUrl.replace(/\/+$/, "")
          : defaults.baseUrl,
      anemia:
        typeof parsed.anemia === "string"
          ? normalizePath(parsed.anemia, defaults.anemia)
          : defaults.anemia,
      diabetes:
        typeof parsed.diabetes === "string"
          ? normalizePath(parsed.diabetes, defaults.diabetes)
          : defaults.diabetes,
      breathing:
        typeof parsed.breathing === "string"
          ? normalizePath(parsed.breathing, defaults.breathing)
          : defaults.breathing,
    };
  } catch {
    return defaults;
  }
}

function buildDemoResult(
  module: Module,
  input: AnalysisInput,
  base: Pick<
    Screening,
    "id" | "patientId" | "module" | "createdAt" | "demo" | "waveform"
  >,
): Screening {
  if (module === "anemia") {
    const redFlag = input.answers?.family === true;
    const hb = 9.8;
    return {
      ...base,
      severity: anemiaSeverity(hb, input.patient.weeks),
      value: `${hb} g/dL`,
      summary: "রক্তস্বল্পতার সম্ভাবনা",
      action: redFlag
        ? "পারিবারিক ইতিহাসের কারণে চিকিৎসকের পরামর্শে Hb Electrophoresis ও CBC পরীক্ষা করুন।"
        : "CBC পরীক্ষায় নিশ্চিত করুন। গর্ভকালীন পরিচর্যা ও আয়রন সম্পর্কে স্বাস্থ্যকর্মীর পরামর্শ নিন।",
      labs: redFlag ? ["CBC", "Hb Electrophoresis"] : ["CBC"],
      metrics: { hb, whiteBalance: "Demo only" },
    };
  }
  if (module === "diabetes") {
    return {
      ...base,
      severity: "yellow",
      value: "Moderate Risk",
      summary: "ডায়াবেটিসের মাঝারি ঝুঁকি",
      action:
        "স্বাস্থ্যকেন্দ্রে HbA1c / OGTT পরীক্ষার পরামর্শ নিন। গর্ভাবস্থায় চিকিৎসক উপযুক্ত পরীক্ষা নির্ধারণ করবেন।",
      labs: ["HbA1c / OGTT"],
      metrics: {
        hr: 76,
        hrv: 42,
        sqi: 94,
        risk: "Moderate",
        pulse: "Illustrative pulse morphology",
      },
    };
  }
  const opposed = input.answers?.opposed === true;
  return {
    ...base,
    severity: opposed ? "red" : "green",
    value: opposed ? "54 BPM • Indrawing" : "38 BPM • In-sync",
    summary: opposed ? "বুক দেবে যাওয়ার নমুনা শনাক্ত" : "শ্বাসের স্বাভাবিক নমুনা",
    action: opposed
      ? "শিশুর শ্বাসকষ্ট বা বুক দেবে গেলে দ্রুত স্বাস্থ্যকেন্দ্রে নিয়ে যান।"
      : "শ্বাসকষ্ট হলে ফলের অপেক্ষা না করে স্বাস্থ্যকর্মীর সাহায্য নিন।",
    labs: opposed ? ["IMCI Pediatric Exam"] : [],
    metrics: {
      rr: opposed ? 54 : 38,
      threshold: fastBreathingThreshold(input.patient.babyMonths),
      indrawing: opposed ? "Detected" : "None",
      phase: opposed ? 170 : 8,
      apnea: "None in demo",
      ie: "1:1.5",
    },
  };
}

/** Creates a typed, mockable screening analysis service with configurable endpoints. */
export function createScreeningService(
  fetcher: typeof fetch = (...args) => fetch(...args),
): ScreeningService {
  const getEndpoints = () => readStoredEndpoints();

  const setEndpoints = (next: Partial<EndpointConfig>): EndpointConfig => {
    const current = readStoredEndpoints();
    const updated: EndpointConfig = {
      baseUrl:
        next.baseUrl !== undefined
          ? sanitizeBaseUrl(next.baseUrl)
          : current.baseUrl,
      anemia:
        next.anemia !== undefined
          ? normalizePath(next.anemia, current.anemia)
          : current.anemia,
      diabetes:
        next.diabetes !== undefined
          ? normalizePath(next.diabetes, current.diabetes)
          : current.diabetes,
      breathing:
        next.breathing !== undefined
          ? normalizePath(next.breathing, current.breathing)
          : current.breathing,
    };
    localStorage.setItem(ENDPOINT_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  };

  const resetEndpoints = (): EndpointConfig => {
    localStorage.removeItem(ENDPOINT_STORAGE_KEY);
    return getDefaultEndpoints();
  };

  const analyze = async (
    module: Module,
    input: AnalysisInput,
    demo: boolean,
  ): Promise<Screening> => {
    const base = {
      id: crypto.randomUUID(),
      patientId: input.patient.id,
      module,
      createdAt: new Date().toISOString(),
      demo,
      waveform: input.waveform,
    };

    if (!demo) {
      if (!input.media?.size)
        throw new Error("প্রথমে ছবি বা ভিডিও ধারণ করুন।");
      const data = new FormData();
      data.append(
        "media",
        input.media,
        `capture.${input.media.type.includes("png") ? "png" : input.media.type.includes("mp4") ? "mp4" : input.media.type.includes("webm") ? "webm" : module === "anemia" ? "jpg" : "webm"}`,
      );
      data.append(
        "context",
        JSON.stringify({ patient: input.patient, answers: input.answers }),
      );
      const endpoints = getEndpoints();
      const targetUrl = `${endpoints.baseUrl}${endpoints[module]}`;
      let response: Response;
      try {
        response = await fetcher(targetUrl, {
          method: "POST",
          body: data,
          signal: AbortSignal.timeout(45000),
        });
      } catch {
        throw new Error(
          "বিশ্লেষণ সেবায় সংযোগ হয়নি। আবার চেষ্টা করুন বা ডেমো মোড ব্যবহার করুন।",
        );
      }
      if (!response.ok)
        throw new Error(`বিশ্লেষণ ব্যর্থ (${response.status})। আবার চেষ্টা করুন।`);
      const result = await response.json();
      if (
        !["green", "yellow", "red"].includes(result.severity) ||
        typeof result.value !== "string" ||
        typeof result.summary !== "string" ||
        typeof result.action !== "string" ||
        !Array.isArray(result.labs) ||
        !result.labs.every((v: unknown) => typeof v === "string") ||
        !result.metrics ||
        typeof result.metrics !== "object" ||
        Array.isArray(result.metrics) ||
        !Object.values(result.metrics).every(
          (v) => typeof v === "string" || typeof v === "number",
        )
      )
        throw new Error("বিশ্লেষণ সেবার ফল সঠিক ফরম্যাটে নেই।");
      return {
        ...base,
        severity: result.severity,
        value: result.value,
        summary: result.summary,
        action: result.action,
        labs: result.labs,
        metrics: result.metrics,
      };
    }

    await new Promise((resolve) => setTimeout(resolve, 650));
    return buildDemoResult(module, input, base);
  };

  return { analyze, getEndpoints, setEndpoints, resetEndpoints };
}

export const defaultScreeningService = createScreeningService();

export const analyze = (
  module: Module,
  input: AnalysisInput,
  demo: boolean,
) => defaultScreeningService.analyze(module, input, demo);
