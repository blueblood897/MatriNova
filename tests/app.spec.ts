import { test, expect } from "@playwright/test";
test("home fits mobile widths, seeds records, and language persists", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "স্বাস্থ্য পরীক্ষা", exact: true }),
  ).toBeVisible();
  for (const width of [375, 390, 430]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/home-${width}.png`,
      fullPage: true,
    });
  }
  await expect(page.getByText("2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "বাং+EN" }).click();
  await expect(page.getByText("Anemia Scanner", { exact: true })).toHaveCount(
    0,
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "বাংলা", exact: true }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("anemia result saves offline, remains in passport, and offers TTS fallback", async ({
  page,
  context,
}) => {
  await page.goto("/screen/anemia");
  await page.getByRole("button", { name: "নমুনা ছবি", exact: true }).click();
  for (const button of await page
    .getByRole("button", { name: "না", exact: true })
    .all())
    await button.click();
  await page.getByRole("button", { name: "স্ক্রিনিং ফল দেখুন" }).click();
  await expect(page.getByText("9.8 g/dL", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "রিপোর্ট ফোনে সংরক্ষণ করুন" }).click();
  await page.getByRole("link", { name: "পাসপোর্টে রিপোর্ট দেখুন" }).click();
  await expect(page.getByText("3টি সংরক্ষিত রিপোর্ট")).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText("3টি সংরক্ষিত রিপোর্ট")).toBeVisible();
  await page.getByRole("button", { name: "শুনুন", exact: true }).first().click();
  await expect(page.getByRole("status")).toContainText("বাংলা কণ্ঠ নেই");
  await page.screenshot({
    path: "test-results/passport-offline.png",
    fullPage: true,
  });
  await context.setOffline(false);
});
test("patient creation, selection, and separate passport persist", async ({
  page,
}) => {
  await page.goto("/patients");
  await page.getByRole("button", { name: "নতুন মা ও শিশু যোগ করুন" }).click();
  await page.getByLabel("মায়ের নাম").fill("রহিমা বেগম");
  await page.getByLabel("শিশুর নাম").fill("শিশু নূর");
  await page
    .getByRole("button", { name: "ফোনে সংরক্ষণ করুন", exact: true })
    .click();
  await page.getByRole("link", { name: /পাসপোর্ট Passport/ }).click();
  await expect(page.getByText("0টি সংরক্ষিত রিপোর্ট")).toBeVisible();
  await page.reload();
  await expect(page.getByText("রহিমা বেগম", { exact: true })).toBeVisible();
});
test("PPG completes a full demo capture and saves waveform", async ({
  page,
}) => {
  await page.goto("/screen/diabetes");
  await page.getByRole("button", { name: "পরবর্তী ধাপ · পালস স্ক্যান" }).click();
  await page.getByRole("button", { name: "৩০ সেকেন্ড স্ক্যান শুরু করুন" }).click();
  await expect(page.getByText("Moderate Risk", { exact: true })).toBeVisible({
    timeout: 40000,
  });
  await expect(
    page.getByText("এটি রক্তে গ্লুকোজ বা HbA1c পরিমাপ নয়।", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "রিপোর্ট ফোনে সংরক্ষণ করুন" }).click();
  await page.getByRole("link", { name: "পাসপোর্টে রিপোর্ট দেখুন" }).click();
  await expect(page.getByAltText("সংরক্ষিত সিগন্যাল")).toBeVisible();
});
test("breathing gate pauses, indrawing sample saves red referral, SOS opens", async ({
  page,
}) => {
  await page.goto("/screen/breathing");
  await page.getByLabel("বুক দেবে যাওয়ার নমুনা").check();
  await page.getByLabel("নড়াচড়ার নমুনা (সময় থামান)").check();
  await page.getByRole("button", { name: "৩০ সেকেন্ড স্ক্যান শুরু করুন" }).click();
  await expect(
    page.getByText("শিশু নড়ছে / হাত স্থির রাখুন — সময় থেমেছে"),
  ).toBeVisible();
  await page.waitForTimeout(1100);
  await expect(page.getByText("0/30s", { exact: true })).toBeVisible();
  await page.getByLabel("নড়াচড়ার নমুনা (সময় থামান)").uncheck();
  await expect(
    page.getByText("54 BPM • Indrawing", { exact: true }),
  ).toBeVisible({ timeout: 40000 });
  await page.getByRole("button", { name: "রিপোর্ট ফোনে সংরক্ষণ করুন" }).click();
  await page.getByRole("button", { name: /জরুরি সেবা/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "৯৯৯ · জরুরি সাহায্য" }),
  ).toHaveAttribute("href", "tel:999");
  await page.screenshot({ path: "test-results/emergency.png", fullPage: true });
});
test("camera denial is recoverable and live API errors do not generate results", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      value: {
        getUserMedia: async () => {
          throw new DOMException("Denied", "NotAllowedError");
        },
      },
    });
  });
  await page.goto("/screen/anemia");
  await page.getByRole("button", { name: "ক্যামেরা চালু করুন" }).click();
  await expect(page.getByRole("alert")).toContainText("ক্যামেরা চালু হয়নি");
  await page.getByRole("button", { name: "নমুনা ছবি" }).click();
  await expect(
    page.getByRole("heading", { name: "তিনটি ছোট প্রশ্ন" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "সেটিংস", exact: true }).click();
  await page.getByRole("switch", { name: "ডেমো মোড" }).click();
  await page.getByRole("button", { name: "বন্ধ করুন" }).click();
  await page.getByRole("button", { name: "আবার ছবি তুলুন" }).click();
  await page
    .getByLabel("ছবি আপলোড", { exact: true })
    .setInputFiles("public/icon-192.png");
  await page.route("**/api/anemia/analyze", (route) =>
    route.fulfill({ status: 503, body: "Unavailable" }),
  );
  for (const button of await page
    .getByRole("button", { name: "না", exact: true })
    .all())
    await button.click();
  await page.getByRole("button", { name: "স্ক্রিনিং ফল দেখুন" }).click();
  await expect(page.getByRole("alert")).toContainText("503");
  await expect(
    page.getByRole("button", { name: "রিপোর্ট ফোনে সংরক্ষণ করুন" }),
  ).toHaveCount(0);
});

test("speech selects a Bengali voice and reads demo provenance", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "SpeechSynthesisUtterance", {
      value: class {
        text: string;
        constructor(text: string) {
          this.text = text;
        }
      },
    });
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [{ lang: "bn-BD", name: "Test Bengali" }],
        cancel: () => {},
        speak: (utterance: SpeechSynthesisUtterance) => {
          (
            window as unknown as { spoken: { text: string; lang: string } }
          ).spoken = { text: utterance.text, lang: utterance.lang };
          utterance.onend?.(new Event("end") as SpeechSynthesisEvent);
        },
      },
    });
  });
  await page.goto("/passport");
  await page.getByRole("button", { name: "শুনুন", exact: true }).first().click();
  const spoken = await page.evaluate(
    () =>
      (window as unknown as { spoken: { text: string; lang: string } }).spoken,
  );
  expect(spoken.lang).toBe("bn-BD");
  expect(spoken.text).toContain("নমুনা");
});

test("live image capture sends multipart media and releases camera tracks", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("matrinova-demo", "false");
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 240;
    const ctx = canvas.getContext("2d")!;
    for (let x = 0; x < 320; x += 4) {
      ctx.fillStyle = x % 8 ? "#444" : "#ddd";
      ctx.fillRect(x, 0, 4, 240);
    }
    const stream = canvas.captureStream(10);
    const original = stream.getTracks()[0].stop.bind(stream.getTracks()[0]);
    stream.getTracks()[0].stop = () => {
      original();
      (window as unknown as { cameraStopped: boolean }).cameraStopped = true;
    };
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: async () => stream },
    });
  });
  let multipart = false;
  await page.route("**/api/anemia/analyze", (route) => {
    const body = route.request().postData() || "";
    multipart =
      body.includes('name="media"') && body.includes('name="context"');
    return route.fulfill({
      json: {
        severity: "yellow",
        value: "10.2 g/dL",
        summary: "পরীক্ষার ফল",
        action: "CBC পরীক্ষা করুন।",
        labs: ["CBC"],
        metrics: { hb: 10.2 },
      },
    });
  });
  await page.goto("/screen/anemia");
  await page.getByRole("button", { name: "ক্যামেরা চালু করুন" }).click();
  await page.getByRole("button", { name: "ছবি তুলুন", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "তিনটি ছোট প্রশ্ন" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => (window as unknown as { cameraStopped: boolean }).cameraStopped,
    ),
  ).toBe(true);
  for (const button of await page
    .getByRole("button", { name: "না", exact: true })
    .all())
    await button.click();
  await page.getByRole("button", { name: "স্ক্রিনিং ফল দেখুন" }).click();
  await expect(page.getByText("10.2 g/dL", { exact: true })).toBeVisible();
  expect(multipart).toBe(true);
  await expect(
    page.getByText("নমুনা রিপোর্ট · বাস্তব পরিমাপ নয়", { exact: true }),
  ).toHaveCount(0);
});

test("ambient background, lavender canvas, touch targets, visible mode toggle, and navigation", async ({
  page,
}) => {
  await page.goto("/");

  // Verify AmbientBackground renders 3 radial orbs behind the shell and Refined Dark #0B0B0D base + 1px borders
  const orbs = page.locator(".ambient-background .ambient-orb");
  await expect(orbs).toHaveCount(3);
  const bgStyles = await page.evaluate(() => {
    const bg = document.querySelector(".ambient-background") as HTMLElement;
    const shell = document.querySelector(".app-shell") as HTMLElement;
    const card = document.querySelector(".patient-card") as HTMLElement;
    const rootBg = getComputedStyle(document.documentElement).backgroundColor;
    const cs = getComputedStyle(bg);
    const scs = getComputedStyle(shell);
    const ccs = getComputedStyle(card);
    return {
      position: cs.position,
      pointerEvents: cs.pointerEvents,
      zIndex: cs.zIndex,
      ambBg: cs.backgroundColor,
      rootBg,
      borderLeft: scs.borderLeftWidth,
      borderRight: scs.borderRightWidth,
      cardBorder: ccs.borderTopWidth,
    };
  });
  expect(bgStyles.position).toBe("fixed");
  expect(bgStyles.pointerEvents).toBe("none");
  expect(bgStyles.zIndex).toBe("0");
  expect(bgStyles.rootBg).toBe("rgb(9, 9, 11)");
  expect(bgStyles.ambBg).toBe("rgb(226, 224, 236)");
  expect(bgStyles.borderLeft).toBe("1px");
  expect(bgStyles.borderRight).toBe("1px");
  expect(bgStyles.cardBorder).toBe("1px");

  // Verify reduced motion pauses ambient orbs
  await page.emulateMedia({ reducedMotion: "reduce" });
  const orbAnim = await orbs.first().evaluate((el) => getComputedStyle(el).animationName);
  expect(orbAnim).toBe("none");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Verify minimum 48x48 touch targets on visible header & nav controls
  const smallTargets = await page.evaluate(() => {
    const els = Array.from(
      document.querySelectorAll("header button, nav a, nav button, main a.button, main button"),
    ) as HTMLElement[];
    return els
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { text: el.innerText.trim(), w: r.width, h: r.height };
      })
      .filter((r) => r.w > 0 && r.h > 0 && (r.w < 47.5 || r.h < 47.5));
  });
  expect(smallTargets).toEqual([]);

  // Visible Demo/Live toggle in header
  const modePill = page.getByRole("button", {
    name: "ডেমো বা লাইভ মোড পরিবর্তন করুন",
  });
  await expect(modePill).toContainText("DEMO");
  await modePill.click();
  await expect(modePill).toContainText("LIVE");
  await modePill.click();
  await expect(modePill).toContainText("DEMO");

  // Navigation across routes and 404 fallback
  await page.getByRole("link", { name: /রোগী Patients/ }).click();
  await expect(page).toHaveURL(/\/patients$/);
  await page.getByRole("link", { name: /পাসপোর্ট Passport/ }).click();
  await expect(page).toHaveURL(/\/passport$/);
  await page.getByRole("link", { name: /হোম Home/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/non-existent-route");
  await expect(page.getByRole("heading", { name: "এই পৃষ্ঠাটি পাওয়া যায়নি" })).toBeVisible();
  await page.goto("/");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: "test-results/home-desktop.png" });
});
