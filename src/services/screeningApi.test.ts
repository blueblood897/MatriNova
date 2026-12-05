import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { analyze, createScreeningService } from "./screeningApi";

const patient = {
  id: "test",
  mother: "Mother",
  age: 28,
  weeks: 32,
  baby: "Baby",
  babyMonths: 4,
  createdAt: "",
};

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("analysis service contract", () => {
  it("labels all simulated outputs and routes family history to confirmation tests", async () => {
    const result = await analyze(
      "anemia",
      { patient, answers: { family: true } },
      true,
    );
    expect(result.demo).toBe(true);
    expect(result.labs).toContain("Hb Electrophoresis");
    expect(result.patientId).toBe(patient.id);
  });
  it("does not fabricate a result when a live endpoint fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );
    await expect(
      analyze("diabetes", { patient, media: new Blob(["capture"]) }, false),
    ).rejects.toThrow("503");
  });
  it("rejects malformed backend results", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ severity: "green", value: "8" }),
      }),
    );
    await expect(
      analyze("anemia", { patient, media: new Blob(["capture"]) }, false),
    ).rejects.toThrow("ফরম্যাট");
  });
  it("keeps patient identity and live provenance controlled by the client", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          severity: "green",
          value: "Normal",
          summary: "Summary",
          action: "Action",
          labs: [],
          metrics: { rr: 38 },
          patientId: "wrong",
          demo: true,
        }),
      }),
    );
    const result = await analyze(
      "breathing",
      { patient, media: new Blob(["capture"]) },
      false,
    );
    expect(result.patientId).toBe("test");
    expect(result.demo).toBe(false);
  });
  it("supports configurable endpoints behind a mockable service interface", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        severity: "green",
        value: "12.4 g/dL",
        summary: "স্বাভাবিক",
        action: "নিয়মিত যত্ন",
        labs: [],
        metrics: { hb: 12.4 },
      }),
    });
    const service = createScreeningService(mockFetch as unknown as typeof fetch);
    service.setEndpoints({
      baseUrl: "https://health.example.org/",
      anemia: "v2/anemia",
    });
    await service.analyze(
      "anemia",
      { patient, media: new Blob(["capture"]) },
      false,
    );
    expect(mockFetch).toHaveBeenCalledWith(
      "https://health.example.org/v2/anemia",
      expect.objectContaining({ method: "POST" }),
    );
    const defaults = service.resetEndpoints();
    expect(defaults.anemia).toBe("/api/anemia/analyze");
  });
});
