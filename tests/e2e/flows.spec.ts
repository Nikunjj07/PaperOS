import { test, expect, type Page } from "@playwright/test";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import jsQR from "jsqr";
import { readFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
async function download(page: Page, name: string) {
  const done = page.waitForEvent("download", { timeout: 10000 });
  await page.getByRole("button", { name }).click();
  return readFile(await (await done).path());
}
test("senders can decorate and export a local proof", async ({ page }) => {
  await page.goto("/send/letter");
  await page.getByLabel("Your message").fill("Fixture");
  await page.getByLabel("Custom heading").fill("From the garden");
  await page.getByLabel("Paper design").selectOption("Botanical");
  await page.getByLabel("Decorative border").check();
  await page.getByLabel("Border style").selectOption("Double");
  await page.getByText("Review letter", { exact: true }).click();
  const png = await loadImage(await download(page, "Download PNG"));
  expect(png.width).toBe(384);
  const pdf = await PDFDocument.load(await download(page, "Download PDF"));
  expect(pdf.getPage(0).getWidth()).toBeCloseTo((56 * 72) / 25.4);
  expect(pdf.getPage(0).getHeight()).toBeCloseTo(
    ((png.height / 8 + 8) * 72) / 25.4,
  );
});
test("Spotify track autofill keeps edits, replaces stale metadata and handles failures", async ({
  page,
}) => {
  const cover = `https://i.scdn.co/image/${"a".repeat(40)}`;
  await page.route(cover, (route) =>
    route.fulfill({
      body: createCanvas(10, 10).toBuffer("image/png"),
      contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  let release!: () => void;
  const delay = new Promise<void>((resolve) => {
    release = resolve;
  });
  const lookups: string[] = [];
  await page.route("**/api/spotify", async (route) => {
    const { id } = route.request().postDataJSON();
    lookups.push(id);
    if (id.startsWith("a")) await delay;
    if (id.startsWith("c"))
      return route.fulfill({ status: 502, json: { error: "Unavailable" } });
    await route.fulfill({
      json: {
        title: "Original",
        artist: "Artist " + id[0],
        details: "Demo · 2025 · 3:05",
        cover,
      },
    });
  });
  await page.goto("/send/music");
  const link = page.getByLabel("Music link");
  const track = (c: string) =>
    `https://open.spotify.com/intl-in/track/${c.repeat(22)}?si=sample`;
  await link.fill(track("a"));
  await expect.poll(() => lookups.length).toBe(1);
  await page.getByLabel("Song title").fill("My edit");
  await page.getByLabel("Personal message").fill("Keep me");
  release();
  await expect(page.getByLabel("Artist")).toHaveValue("Artist a");
  await expect(page.getByLabel("Song title")).toHaveValue("My edit");
  await expect(page.getByLabel("Album, year")).toHaveValue(
    "Demo · 2025 · 3:05",
  );
  await page.getByText("Include Spotify cover").click();
  await expect(page.getByText("Remove Spotify cover")).toBeVisible();
  await link.fill(track("b"));
  await expect(page.getByLabel("Artist")).toHaveValue("Artist b");
  await expect(page.getByText("Include Spotify cover")).toBeVisible();
  await link.fill(track("c"));
  await expect(page.getByText("Retry lookup")).toBeVisible();
  await expect(page.getByLabel("Artist")).toHaveValue("");
  await expect(page.getByLabel("Personal message")).toHaveValue("Keep me");
  await expect(page.getByLabel("Favourite timestamp")).toHaveValue("");
  expect(lookups).toEqual(["a".repeat(22), "b".repeat(22), "c".repeat(22)]);
});
test("three souvenir templates share a real vector tile format and preserve the story", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 810 });
  await page.route("https://photon.komoot.io/**", (route) =>
    route.fulfill({
      json: {
        features: [
          {
            geometry: { coordinates: [0.011, 0.011] },
            properties: { name: "Sample", country: "Test" },
          },
        ],
      },
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
  // Synthetic MVT with one primary road crossing the tile's centre.
  await page.route("https://tiles.openfreemap.org/**", (route) => {
    const headers = { "Access-Control-Allow-Origin": "*" };
    return route.request().url().endsWith(".pbf")
      ? route.fulfill({
          headers,
          body: Buffer.from(
            "GjZ4AgoOdHJhbnNwb3J0YXRpb24aBWNsYXNzIgkKB3ByaW1hcnkSEBICAAAYAiIICQCAIAqAQAA=",
            "base64",
          ),
        })
      : route.fulfill({
          headers,
          json: {
            tiles: [
              "https://tiles.openfreemap.org/planet/test/{z}/{x}/{y}.pbf",
            ],
          },
        });
  });
  await page.goto("/");
  await page.getByRole("link", { name: /Location Souvenirs/ }).click();
  await expect(page.locator("fieldset button[aria-pressed]")).toHaveCount(3);
  await expect(page.getByLabel("Place or coordinates")).toHaveAttribute(
    "placeholder",
    "Delhi or 28.6139, 77.2090",
  );
  await page.getByLabel("Place or coordinates").fill("Sample");
  await page.getByText("Find place", { exact: true }).click();
  await page.getByText("Sample, Test").click();
  await expect(page.getByLabel("Printed place name")).toHaveValue("Sample");
  await page.getByLabel("Visit date").fill("2025-07-01");
  await page.getByRole("textbox", { name: "Memory" }).fill("First visit");
  const review = page.getByText("Review souvenir", { exact: true });
  await review.click();
  await page.getByText("Back to editing").click();
  await page.getByText("Map Poster", { exact: true }).click();
  await expect(page.getByLabel("Visit date")).toHaveCount(0);
  await review.click();
  await page.getByText("Back to editing").click();
  await page.getByText("Memory Postcard", { exact: true }).click();
  await expect(page.getByLabel("Handwritten note")).toHaveValue("First visit");
  await review.click();
  await expect(page.locator("main [role=alert]")).toContainText(
    "Add a photograph",
  );
  await page.getByLabel("Choose photo").setInputFiles({
    name: "example.png",
    mimeType: "image/png",
    buffer: createCanvas(200, 200).toBuffer("image/png"),
  });
  await page.getByRole("button", { name: "Rotate" }).waitFor();
  await review.click();
  await expect(page.getByText("Ready to send?")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
});
test("Pocket Planetarium previews only the selected three sky prints", async ({
  page,
}, info) => {
  test.setTimeout(30000);
  await page.setViewportSize({ width: 360, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: /Pocket Planetarium/ }).click();
  await expect(
    page.getByRole("button", { name: "Light", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator("input[type=date]").fill("2024-02-14");
  await page.locator("input[type=time]").fill("21:42");
  await expect(page.getByLabel("Time (IST)")).toHaveValue("21:42");
  await expect(page.getByLabel("UTC offset")).toHaveCount(0);
  await expect(page.getByLabel("Place or coordinates")).toHaveAttribute(
    "placeholder",
    "Delhi or 28.6139, 77.2090",
  );
  await page.getByLabel("Place or coordinates").fill("28.6139, 77.2090");
  await page.getByText("Find place", { exact: true }).click();
  await page.getByText(/Use coordinates/).click();
  await page.getByLabel("Printed place name").fill("Delhi");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.getByLabel("Bright star names").check();
  await page.getByLabel("Planets above the horizon").check();
  await page.getByLabel("Star density").selectOption("3");
  for (const name of ["Star Map", "Moon Memory", "Solar System Snapshot"]) {
    await page.getByRole("button", { name, exact: true }).click();
    if (name === "Solar System Snapshot")
      await page.getByLabel("Planet names").check();
    await page.getByText("Review sky print", { exact: true }).click();
    await expect(page.getByText("Ready to send?")).toBeVisible();
    expect(
      await page
        .locator(".slip canvas")
        .evaluate((c) => (c as HTMLCanvasElement).height),
    ).toBeGreaterThan(450);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
    await page.screenshot({
      path: info.outputPath(name + ".png"),
      fullPage: true,
    });
    await page.getByText("Back to editing").click();
  }
});
test("random comics preserve notes and the last good pick when shuffling fails", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 812 });
  const canvas = createCanvas(360, 300);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, 360, 300);
  ctx.strokeRect(10, 10, 340, 280);
  const image = canvas.toDataURL("image/png");
  const previous: number[] = [];
  await page.route("**/api/comic", (route) => {
    previous.push(route.request().postDataJSON().previous);
    if (previous.length === 3)
      return route.fulfill({ status: 502, json: { error: "Try again" } });
    return route.fulfill({
      json: {
        num: previous.length,
        title: "Example",
        image,
        alt: "Bonus line",
        proof: "a".repeat(64),
      },
    });
  });
  await page.route("**/api/send", (route) =>
    route.fulfill({ status: 201, json: {} }),
  );
  await page.route("**/api/access", (route) =>
    route.fulfill({ json: { allowed: true } }),
  );
  await page.goto("/");
  await page.getByRole("link", { name: /Miniature Comic Strips/ }).click();
  await expect(page.getByText("Review comic")).toBeDisabled();
  await page.getByText("Pick random", { exact: true }).click();
  await expect(page.getByAltText("xkcd: Example")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.getByLabel("Personal message").fill("For you");
  await page.getByLabel("Print hover text").check();
  await page.getByText("Shuffle", { exact: true }).click();
  await expect(page.getByText("#2 · Example")).toBeVisible();
  await page.getByText("Shuffle", { exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(
    "Try again",
  );
  expect(previous).toEqual([0, 1, 2]);
  await page.getByText("Review comic").click();
  await expect(page.locator(".slip canvas")).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  const request = page.waitForRequest("**/api/send");
  await page.getByText("Send comic", { exact: true }).click();
  expect((await request).postDataJSON().letter.blocks[0]).toMatchObject({
    num: 2,
    image,
    includeAlt: true,
    message: "For you",
  });
  await expect(page.getByText("Your comic is on its way.")).toBeVisible();
});
test("responsive postal forms", async ({ page }, info) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const width of [360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 860 });
    for (const path of [
      "/",
      "/send/letter",
      "/send/photograph",
      "/send/doodle",
      "/send/postcard",
      "/send/music",
      "/music-memories",
      "/location-souvenirs",
      "/pocket-planetarium",
      "/miniature-comics",
      "/daily-newspaper",
      "/send/time-capsule",
      "/send/surprise",
    ]) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        `${path} ${width}`,
      ).toBeLessThanOrEqual(width);
      if (path === "/") {
        await expect(page.locator(".home a h2")).toHaveText([
          "Letter",
          "Doodle",
          "Postcard",
          "Surprise",
          "Music Memories",
          "Location Souvenirs",
          "Pocket Planetarium",
          "Miniature Comic Strips",
          "The Paper Post",
        ]);
        await expect(page.locator(".home .choose")).toHaveText([
          "Letters & postcards",
          "Paper keepsakes",
        ]);
        await expect(page.locator(".card .art")).toHaveCount(8);
        await expect(page.locator(".card .num, .card .arrow")).toHaveCount(0);
        for (const group of await page.locator(".cards").all()) {
          const tops = await group
            .locator(".card")
            .evaluateAll((cards) =>
              cards.map((card) => card.getBoundingClientRect().top),
            );
          expect(new Set(tops).size).toBe(width > 850 ? 1 : 2);
        }
        await page.screenshot({
          path: info.outputPath(`home-${width}.png`),
          fullPage: true,
        });
      }
    }
  }
  expect(errors).toEqual([]);
});
test("keyboard, touch and paper limit feedback", async ({ browser }, info) => {
  const context = await browser.newContext({
    baseURL: "http://127.0.0.1:3111",
    hasTouch: true,
    isMobile: true,
    viewport: { width: 390, height: 840 },
  });
  const page = await context.newPage();
  await page.goto("/");
  await page.getByRole("button", { name: "How it works" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("heading", { name: "Doodle" }).tap();
  await page.getByLabel("Drawing surface").tap();
  await page.getByText("Review letter").tap();
  await expect(page.getByText("Back to editing")).toBeVisible();
  await page.goto("/send/letter");
  await page.getByLabel("Your message").fill("Long line\n".repeat(50));
  await expect(page.locator("main [role=alert]")).toContainText("Shorten");
  await expect(page.getByText("Review letter")).toBeDisabled();
  await page.screenshot({ path: info.outputPath("limit.png"), fullPage: true });
  await context.close();
});
function fakeBluetooth() {
  class Channel extends EventTarget {
    properties = { writeWithoutResponse: true, notify: true };
    uuid = "ae02";
    value?: DataView;
    async startNotifications() {
      return this;
    }
    async writeValueWithoutResponse(data: Uint8Array) {
      if (data.length > 180) throw Error("Oversized write");
      if (data[2] === 163 && data.length === 9) {
        this.value = new DataView(
          Uint8Array.of(81, 120, 163, 1, 3, 0, 0, 18, 39, 136, 255).buffer,
        );
        this.dispatchEvent(new Event("characteristicvaluechanged"));
      } else {
        const root = document.documentElement;
        if (root.dataset.interrupt) {
          delete root.dataset.interrupt;
          throw new DOMException("Disconnected");
        }
        root.dataset.writes = String(1 + Number(root.dataset.writes || 0));
      }
    }
  }
  const channel = new Channel();
  const svc = {
    getCharacteristic: async () => channel,
    getCharacteristics: async () => [channel],
  };
  const gatt = {
    connected: false,
    disconnect() {
      this.connected = false;
    },
    async connect() {
      this.connected = true;
      return this;
    },
    getPrimaryService: async () => svc,
  };
  const device = Object.assign(new EventTarget(), { name: "SC03h-F43F", gatt });
  Object.defineProperty(navigator, "bluetooth", {
    value: { requestDevice: async () => device },
  });
  Object.defineProperty(window, "BluetoothUUID", {
    value: { getCharacteristic: (n: number) => n.toString(16) },
  });
}
test("newspaper editions, public archive, local journal and invitation review", async ({
  page,
}, info) => {
  await page.goto("/");
  await page.getByRole("link", { name: /The Paper Post/ }).click();
  await expect(page.locator(".editions button")).toHaveCount(5);
  await expect(page.getByLabel("Weather city")).toHaveValue("Delhi");
  await page.screenshot({
    path: info.outputPath("newsstand.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1068, height: 600 });
  await page.getByText("Generate newspaper").click();
  await expect(page.locator(".slip canvas")).toBeVisible();
  const checkDownloads = async () => {
    const preview = page.locator(".newsstand .preview");
    const bottom = await preview
      .locator("canvas")
      .evaluate((canvas) => canvas.getBoundingClientRect().bottom);
    for (const control of [
      preview.getByText(/mm feed/),
      preview.getByText("Download PNG"),
      preview.getByText("Download PDF"),
    ]) {
      expect(
        await control.evaluate((el) => el.getBoundingClientRect().top),
      ).toBeGreaterThanOrEqual(bottom);
    }
  };
  await checkDownloads();
  await page.setViewportSize({ width: 360, height: 810 });
  await checkDownloads();
  await page.getByLabel("Your name").fill("Private sender");
  const requests: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/newspaper")) requests.push(r.postData() ?? "");
  });
  for (const edition of [
    "Morning Post",
    "Curious Times",
    "Slow Times",
    "Afternoon Nonsense",
  ]) {
    await page
      .getByRole("button", { name: new RegExp("The " + edition) })
      .click();
    await page.getByText("Generate newspaper").click();
    await expect(page.locator(".slip canvas")).toBeVisible();
    await expect(
      page.getByText("Saved in the public issue archive."),
    ).toBeVisible();
    await expect(page.locator(".editions input")).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  }
  expect(requests).toHaveLength(4);
  expect(requests.join("")).not.toContain("Private sender");
  await page.getByText("Previous issues").click();
  await expect(page.locator(".issue-calendar")).toBeVisible();
  await expect(page.getByText(/Choose a saved issue/)).toBeVisible();
  await page.getByRole("button", { name: /The Personal Gazette/ }).click();
  await page.getByLabel("Today's plans").fill("A private plan");
  await page.getByText("Generate newspaper").click();
  await expect(page.getByText(/Private preview/)).toBeVisible();
  expect(requests).toHaveLength(4);
  expect((await loadImage(await download(page, "Download PNG"))).width).toBe(
    384,
  );
  expect(
    (
      await PDFDocument.load(await download(page, "Download PDF"))
    ).getPageCount(),
  ).toBe(1);
  await page.screenshot({
    path: info.outputPath("gazette.png"),
    fullPage: true,
  });
  await page.getByText("Review newspaper").click();
  await expect(page.getByLabel("Invitation code")).toBeVisible();
  expect(
    (await page.request.post("/api/continue", { data: {} })).status(),
  ).toBe(401);
  expect(
    (
      await page.request.post("/api/newspaper", {
        data: { edition: "Personal Gazette", day: "2027-01-01" },
      })
    ).status(),
  ).toBe(400);
});
test("public downloads, private invitations and immediate revocation", async ({
  page,
  browser,
}, info) => {
  await page.setViewportSize({ width: 360, height: 820 });
  const guest = await browser.newPage({
    viewport: { width: 360, height: 820 },
    baseURL: "http://127.0.0.1:3111",
  });
  for (const name of ["invite", "invitations", "revoke", "replace", "limits"]) {
    expect(
      (await guest.request.post("/api/" + name, { data: {} })).status(),
    ).toBe(401);
  }
  await guest.goto("/send/letter");
  await guest.getByLabel("Your message").fill("Private note");
  await guest.getByText("Review letter").click();
  await expect(guest.getByLabel("Invitation code")).toBeVisible();
  await expect(guest.getByRole("button", { name: "Send letter" })).toHaveCount(
    0,
  );
  expect((await loadImage(await download(guest, "Download PNG"))).width).toBe(
    384,
  );
  await guest.screenshot({
    path: info.outputPath("invite-review.png"),
    fullPage: true,
  });
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@example.org");
  await page.getByLabel("Password").fill("fixture");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Invitations", exact: true }).click();
  await page.getByLabel("Private label").fill("Test friend");
  await expect(page.getByLabel("Per day")).toHaveValue("3");
  const preset = page.getByRole("combobox", { name: "Sending limits" });
  await preset.selectOption("One letter");
  await expect(page.getByLabel("Total")).toHaveValue("1");
  await expect(page.getByLabel("Per day")).toHaveValue("");
  await preset.selectOption("No individual limits");
  await expect(page.getByLabel("Total")).toHaveValue("");
  await preset.selectOption("Guest");
  await expect(page.getByLabel("Per day")).toHaveValue("1");
  await expect(page.getByLabel("Per week")).toHaveValue("3");
  for (const limits of [
    { dailyLimit: 21 },
    { weeklyLimit: 141 },
    { totalLimit: 0 },
  ]) {
    expect(
      (
        await page.request.post("/api/invite", {
          data: { label: "Out of range", ...limits },
        })
      ).status(),
    ).toBe(400);
  }
  await page.getByRole("button", { name: "Generate code" }).click();
  const code = await page.locator("output").innerText();
  await page.getByText("Done", { exact: true }).click();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  await guest.getByLabel("Invitation code").fill(code.toLowerCase());
  await guest.getByText("Unlock sending").click();
  const sendButton = guest.getByRole("button", { name: "Send letter" });
  await expect(sendButton).toBeVisible();
  await expect(guest.getByText(/1 per day · 3 per week/)).toBeVisible();
  expect(
    (await guest.context().cookies()).some(
      (c) =>
        c.name === "paperos-sender" && c.httpOnly && c.sameSite === "Strict",
    ),
  ).toBe(true);
  expect(
    (await page.request.post("/api/redeem", { data: { code } })).status(),
  ).toBe(403);
  expect(
    (await guest.request.post("/api/invitations", { data: {} })).status(),
  ).toBe(401);
  await page.getByText("Refresh invitations").click();
  await expect(page.getByText("Redeemed", { exact: true })).toBeVisible();
  const entry = page.locator("article").filter({ hasText: "Test friend" });
  await entry.getByText("Edit limits").click();
  await entry.getByLabel("Sending limits").selectOption("Close friend");
  await entry.getByLabel("Per week").fill("12");
  await entry.getByLabel("Total").fill("30");
  await expect(entry.getByLabel("Sending limits")).toHaveValue("Custom");
  await entry.getByText("Save limits").click();
  await expect(
    entry.getByText("5 per day · 12 per week · 30 total"),
  ).toBeVisible();
  await page.screenshot({
    path: info.outputPath("invitations.png"),
    fullPage: true,
  });
  for (const p of [page, guest])
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(360);
  page.on("dialog", (d) => d.accept());
  await page.getByText("Replace", { exact: true }).click();
  const replacement = await page.locator("output").innerText();
  await page.getByText("Done", { exact: true }).click();
  await sendButton.click();
  await expect(guest.getByLabel("Invitation code")).toBeVisible();
  await guest.getByLabel("Invitation code").fill(replacement);
  await guest.getByText("Unlock sending").click();
  await expect(sendButton).toBeVisible();
  await expect(
    guest.getByText(/5 per day · 12 per week · 30 total/),
  ).toBeVisible();
  await page.getByText("Revoke", { exact: true }).click();
  await expect(page.getByText("Revoked", { exact: true })).toHaveCount(2);
  expect((await guest.request.post("/api/send", { data: {} })).status()).toBe(
    403,
  );
  await guest.close();
});
async function send(page: Page) {
  await page.getByRole("button", { name: "Review letter" }).click();
  await page.getByRole("button", { name: "Back to editing" }).click();
  await page.getByRole("button", { name: "Review letter" }).click();
  await page.getByRole("button", { name: "Send letter" }).click();
  await expect(page.locator("body")).toHaveText("Your letter is on its way.");
}
test("all formats, restricted owner, BLE interruption, retry, physical confirmation and archive", async ({
  page,
  context,
}, info) => {
  const errors: string[] = [];
  test.setTimeout(190000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(fakeBluetooth);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);
  expect((await page.request.post("/api/stats", { data: {} })).status()).toBe(
    401,
  );
  expect((await page.request.post("/api/send", { data: {} })).status()).toBe(
    403,
  );
  await page.getByLabel("Email").fill("other@example.org");
  await page.getByLabel("Password").fill("fixture");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await page.getByLabel("Email").fill("owner@example.org");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(
    page.getByRole("link", { name: /Music Memories/ }),
  ).toHaveAttribute("href", "/music-memories");
  await page.getByRole("button", { name: "Mailbox", exact: true }).click();
  await expect(page.getByText("No letters ready to print.")).toBeVisible();
  await page.getByText("Share mailbox QR").click();
  const qr = await loadImage(await download(page, "Download QR"));
  const qrCtx = createCanvas(qr.width, qr.height).getContext("2d");
  qrCtx.drawImage(qr, 0, 0);
  expect(
    jsQR(
      qrCtx.getImageData(0, 0, qr.width, qr.height).data,
      qr.width,
      qr.height,
    )?.data,
  ).toBe(new URL("/", page.url()).href);
  await page.getByText("Hide mailbox QR").click();
  const sender = await context.newPage();
  const { code, id } = await (
    await page.request.post("/api/invite", {
      data: { label: "Flow fixture", dailyLimit: 8 },
    })
  ).json();
  expect(
    (await sender.request.post("/api/redeem", { data: { code } })).ok(),
  ).toBe(true);
  sender.on("pageerror", (e) => errors.push(e.message));
  const photo = createCanvas(300, 250);
  const c = photo.getContext("2d");
  c.fillStyle = "orange";
  c.fillRect(0, 0, 150, 100);
  for (const format of [
    "time-capsule",
    "letter",
    "receipt",
    "photograph",
    "doodle",
    "postcard",
    "music",
    "surprise",
  ]) {
    if (format === "receipt") {
      await sender.setViewportSize({ width: 390, height: 844 });
      await sender.goto("/");
      await sender.getByRole("link", { name: /Music Memories/ }).click();
      await sender
        .getByLabel("Music link")
        .fill("https://youtu.be/abcdefghijk");
      await sender.getByLabel("Song title").fill("Sample");
      await sender.getByLabel("Artist").fill("Example");
      await sender.getByLabel("Dedication").fill("For Sam");
      await sender.getByLabel("Listening memory").fill("secret train ride");
      await sender.getByLabel("Listening date").fill("2025-09-19");
      await sender.getByLabel("Where (optional)").fill("Lisbon");
      await sender
        .locator("input[type=file]")
        .first()
        .setInputFiles({
          name: "cover.png",
          mimeType: "image/png",
          buffer: photo.toBuffer("image/png"),
        });
      await sender.getByRole("button", { name: "Rotate" }).waitFor();
      await sender.getByText("Review receipt").click();
      await sender.screenshot({
        path: info.outputPath("receipt.png"),
        fullPage: true,
      });
      await sender.getByText("Send receipt").click();
      await expect(
        sender.getByText("Your receipt is on its way."),
      ).toBeVisible();
      await sender.setViewportSize({ width: 1280, height: 720 });
      continue;
    }
    await sender.goto("/send/" + format);
    if (["time-capsule", "letter", "surprise"].includes(format)) {
      await sender.getByLabel("Your message").fill("secret " + format);
      if (format === "time-capsule")
        await sender
          .locator("input[type=datetime-local]")
          .fill("2099-01-01T12:00");
      if (format === "surprise") {
        await sender.getByText("+ Location").click();
        await sender.getByLabel("Location").fill("Paris");
        await sender.getByLabel("Move up").last().click();
      }
    }
    if (["photograph", "postcard"].includes(format)) {
      await sender
        .locator("input[type=file]")
        .first()
        .setInputFiles({
          name: "example.png",
          mimeType: "image/png",
          buffer: photo.toBuffer("image/png"),
        });
      await sender.getByRole("button", { name: "Rotate" }).click();
      await sender.getByLabel("Crop", { exact: true }).selectOption("1");
      if (format === "postcard")
        await sender.getByLabel("Postcard message").fill("Wish you were here.");
    }
    if (format === "doodle") {
      const rect = (await sender.getByLabel("Drawing surface").boundingBox())!;
      await sender.mouse.move(rect.x + 40, rect.y + 40);
      await sender.mouse.down();
      await sender.mouse.move(rect.x + 150, rect.y + 130, { steps: 10 });
      await sender.mouse.up();
      await sender.getByLabel("Undo").click();
      await sender.getByLabel("Redo").click();
    }
    if (format === "music") {
      await sender
        .getByLabel("Music link")
        .fill("https://youtu.be/abcdefghijk");
      await sender.getByLabel("Song title").fill("Sample");
      await sender.getByLabel("Artist").fill("Example");
    }
    await sender.getByText("Send anonymously").click();
    await expect(sender.locator(".slip canvas")).toBeVisible();
    await sender.screenshot({
      path: info.outputPath(format + ".png"),
      fullPage: true,
    });
    await send(sender);
  }
  await sender.goto("/send/letter");
  await sender.getByLabel("Your message").fill("Over the limit");
  await sender.getByText("Review letter").click();
  const blocked = sender.waitForResponse("**/api/send");
  await sender.getByRole("button", { name: "Send letter" }).click();
  const response = await blocked;
  expect(response.status()).toBe(429);
  expect(Number(response.headers()["retry-after"])).toBeGreaterThan(0);
  await expect(sender.getByRole("main").getByRole("alert")).toContainText(
    "midnight IST",
  );
  expect((await loadImage(await download(sender, "Download PNG"))).width).toBe(
    384,
  );
  for (const [weeklyLimit, totalLimit] of [
    [8, null],
    [null, 8],
  ]) {
    const saved = await page.request.post("/api/limits", {
      data: { id, dailyLimit: null, weeklyLimit, totalLimit },
    });
    expect(saved.ok()).toBe(true);
    const retry = sender.waitForResponse("**/api/send");
    await sender.getByRole("button", { name: "Send letter" }).click();
    const limit = await retry;
    expect(limit.status()).toBe(429);
    if (weeklyLimit)
      expect(Number(limit.headers()["retry-after"])).toBeGreaterThan(0);
    else expect(limit.headers()["retry-after"]).toBeUndefined();
    await expect(sender.getByRole("main").getByRole("alert")).toContainText(
      weeklyLimit ? "Monday" : "Ask the mailbox owner",
    );
  }
  await expect(page.getByText("7", { exact: true })).toBeVisible({
    timeout: 15000,
  });
  const counts = await (
    await page.request.post("/api/stats", { data: {} })
  ).json();
  expect(counts).toMatchObject({ scheduled: 1, available: 7, active: null });
  expect(JSON.stringify(counts)).not.toContain("secret");
  const claims = await Promise.all(
    [0, 1].map(() => page.request.post("/api/claim", { data: {} })),
  );
  expect(claims.map((r) => r.status()).sort()).toEqual([200, 409]);
  const { token } = await claims.find((r) => r.ok())!.json();
  expect(
    (await page.request.post("/api/release", { data: { token } })).ok(),
  ).toBe(true);
  await expect(page.locator("body")).not.toContainText("secret");
  await expect(page.locator("canvas")).toHaveCount(0);
  await page.getByText("Connect printer", { exact: true }).click();
  await page.screenshot({
    path: info.outputPath("mailbox.png"),
    fullPage: true,
  });
  await page.evaluate(
    () => (document.documentElement.dataset.interrupt = "yes"),
  );
  await page.getByText("Print Next Letter").click();
  await expect(
    page.getByText("Did your letter print successfully?"),
  ).toBeVisible();
  await expect(page.locator("main [role=alert]")).toContainText("interrupted");
  await page.getByText("Resolve later").click();
  await page.reload();
  await page.getByText("Mailbox", { exact: true }).click();
  await page.getByText("Connect printer", { exact: true }).click();
  await page.getByText("Print again").click();
  await expect(page.getByText("Yes, archive it")).toBeVisible({
    timeout: 12000,
  });
  await expect(page.locator("body")).not.toContainText("secret");
  expect(
    await page.evaluate(() => Number(document.documentElement.dataset.writes)),
  ).toBeGreaterThan(1);
  await page.getByText("Yes, archive it").click();
  await expect(page.getByText("Archived.")).toBeVisible();
  await page.getByText("Archive", { exact: true }).click();
  await page.getByRole("button", { name: "Add favourite" }).click();
  await expect(
    page.getByRole("button", { name: "Remove favourite" }),
  ).toBeVisible();
  await page.getByLabel("Favourites only").check();
  await expect(
    page.getByRole("button", { name: "Remove favourite" }),
  ).toBeVisible();
  const view = page.waitForResponse((r) => r.url().endsWith("/api/view"));
  await page.getByText("View ·", { exact: false }).click();
  expect((await (await view).json()).content.blocks[0].text).toBe(
    "secret letter",
  );
  expect((await loadImage(await download(page, "Download PNG"))).width).toBe(
    384,
  );
  expect(
    (
      await PDFDocument.load(await download(page, "Download PDF"))
    ).getPageCount(),
  ).toBe(1);
  await page.getByText("Reprint archived letter").click();
  await expect(page.getByText(/Reprint sent/)).toBeVisible({ timeout: 12000 });
  await page.getByText("Mailbox", { exact: true }).click();
  await page.getByText("Print Next Letter").click();
  // The receipt includes artwork and a QR; allow for paced writes and cooling.
  await expect(page.getByText("Yes, archive it")).toBeVisible({
    timeout: 45000,
  });
  await page.getByText("Yes, archive it").click();
  await expect(page.getByText("Archived.")).toBeVisible();
  await page.getByText("Archive", { exact: true }).click();
  const receiptView = page.waitForResponse((r) =>
    r.url().endsWith("/api/view"),
  );
  await page.getByText("View ·", { exact: false }).first().click();
  expect((await (await receiptView).json()).content.blocks[0]).toMatchObject({
    receipt: {
      memory: "secret train ride",
      dedication: "For Sam",
      day: "2025-09-19",
      place: "Lisbon",
    },
    image: expect.stringMatching(/^data:image\/png/),
  });
  await expect(page.locator(".slip canvas")).toBeVisible();
  await page.getByText("Settings", { exact: true }).click();
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await page.getByLabel(/Print depth/).fill("6");
  await page.getByLabel("Bold text").check();
  await page.getByLabel("Regular text font").selectOption("thermal");
  await expect(page.getByLabel("Thermal font sample")).toBeVisible();
  await expect(page.getByLabel("Photo dithering")).toHaveCount(0);
  await page.getByLabel("Accept new letters").uncheck();
  await page.getByText("Save preferences").click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  await page.getByRole("button", { name: "Printer", exact: true }).click();
  await expect(page.getByText(/Text · depth 6\/7/)).toBeVisible();
  await page.getByText("Depth comparison", { exact: true }).click();
  await expect(page.getByText("Test sent. Check the paper.")).toBeVisible({
    timeout: 16000,
  });
  await page.getByText("Settings", { exact: true }).click();
  await page.getByRole("button", { name: "Image", exact: true }).click();
  await expect(page.getByLabel("Regular text font")).toHaveValue("thermal");
  await page.getByLabel(/Native grayscale/).check();
  await page.getByText("Save preferences").click();
  await expect(page.getByText("Preferences saved.")).toBeVisible();
  await page.getByText("Mailbox", { exact: true }).click();
  await expect(page.getByText("Print Next Letter")).toBeDisabled();
  await page.getByText("Open printer tests").click();
  await page.getByRole("button", { name: "Print note · text mode" }).click();
  await expect(page.getByText(/Sent the text sample/)).toBeVisible({
    timeout: 12000,
  });
  await expect(page.getByText("Test image", { exact: true })).toBeDisabled();
  await expect(page.getByText(/Android reference · energy 5330/)).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByText("Print grayscale test").click();
  await expect(page.getByText("Print grayscale test")).toBeEnabled();
  await expect(page.getByText("Bars printed correctly")).toHaveCount(0);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByText("Print grayscale test").click();
  await expect(page.getByText("Bars printed correctly")).toBeEnabled({
    timeout: 12000,
  });
  await page.getByText("Bars printed correctly").click();
  await expect(page.getByText("Test image", { exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Print quality check" }).click();
  await expect(page.getByText(/three solid squares/)).toBeVisible({
    timeout: 16000,
  });
  await page.getByText("Test image", { exact: true }).click();
  await expect(page.getByText("Test sent. Check the paper.")).toBeVisible({
    timeout: 16000,
  });
  await page.getByText("Disconnect", { exact: true }).click();
  await expect(page.getByText("Test image", { exact: true })).toBeDisabled();
  await sender.goto("/send/letter");
  await expect(sender.getByText("Submissions are paused.")).toBeVisible();
  await page.getByText("Sign out", { exact: true }).click();
  await expect(page).toHaveURL(/login/);
  expect((await page.request.post("/api/stats", { data: {} })).status()).toBe(
    401,
  );
  expect(errors).toEqual([]);
});
test("owner newspaper shortcut and scheduled signed edition", async ({
  page,
  browser,
}) => {
  await page.addInitScript(fakeBluetooth);
  await page.goto("/login");
  await page.getByLabel("Email").fill("owner@example.org");
  await page.getByLabel("Password").fill("fixture");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByText("Print today’s newspaper →").click();
  await page.getByText("Generate newspaper").click();
  await expect(page.getByText("Print this issue")).toBeDisabled();
  const before = await (
    await page.request.post("/api/stats", { data: {} })
  ).json();
  const settings = {
    ...before.settings,
    accepting: true,
    nativeGray: false,
    maxHeight: 600,
  };
  const guest = await browser.newPage({ baseURL: "http://127.0.0.1:3111" });
  try {
    expect(
      (await page.request.post("/api/save", { data: settings })).ok(),
    ).toBe(true);
    const { code } = await (
      await page.request.post("/api/invite", {
        data: { label: "Newspaper fixture" },
      })
    ).json();
    await guest.goto("/daily-newspaper");
    await guest.getByText("Generate newspaper").click();
    await guest.getByText("Review newspaper").click();
    await guest.getByLabel("Schedule delivery").fill("2099-01-01T12:00");
    await guest.getByLabel("Invitation code").fill(code);
    await guest.getByText("Unlock sending").click();
    await guest.getByText("Send newspaper").click();
    await expect(
      guest.getByText("Your newspaper is on its way."),
    ).toBeVisible();
    const after = await (
      await page.request.post("/api/stats", { data: {} })
    ).json();
    expect(after.scheduled).toBe(before.scheduled + 1);
    await page.reload();
    await page.getByText("Print today’s newspaper →").click();
    await page.getByText("Generate newspaper").click();
    await expect(page.getByText(/mm feed · \d+ strips/)).toBeVisible();
    await page.getByText("Connect printer", { exact: true }).click();
    const prompts: string[] = [];
    page.on("dialog", async (dialog) => {
      prompts.push(dialog.message());
      await dialog.accept();
    });
    await page.getByText("Print this issue").click();
    await expect(
      page.getByText("Transfer finished. Check the paper."),
    ).toBeVisible({ timeout: 45000 });
    expect(prompts[0]).toContain("Continue with strip 2");
    expect(
      (await (await page.request.post("/api/stats", { data: {} })).json())
        .printed,
    ).toBe(before.printed);
  } finally {
    await page.request.post("/api/save", { data: before.settings });
    await guest.close();
  }
});
