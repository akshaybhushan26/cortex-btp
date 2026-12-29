const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { spawn } = require("node:child_process");
const fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cortex-e2e-"));
const python = process.env.PYTHON || ".api/bin/python";
const run = (args) =>
  spawn(python, args, {
    stdio: "inherit",
    env: {
      ...process.env,
      CORTEX_DB: path.join(tmp, "test.sqlite"),
      SUPABASE_URL: "",
      DATABASE_URL: "",
      OPENAI_API_KEY: "",
    },
  });
const api = run(["-m", "uvicorn", "backend.main:app", "--port", "8011"]);
const web = run([
  "-m",
  "http.server",
  "8090",
  "--bind",
  "127.0.0.1",
  "--directory",
  "apps/mobile/dist",
]);
let browser, page;
const errors = [];
async function test() {
  browser = await chromium.launch({ channel: "chrome" });
  page = await browser.newPage({
    viewport: {
      width: Number(process.env.CORTEX_WIDTH || 393),
      height: Number(process.env.CORTEX_HEIGHT || 852),
    },
  });
  page.setDefaultTimeout(8000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") console.error(e.text().slice(0, 300));
  });
  await page.route("http://127.0.0.1:8000/**", (r) =>
    r.continue({ url: r.request().url().replace(":8000/", ":8011/") }),
  );
  await page.goto("http://127.0.0.1:8090");
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).last();
  const click = (name) => button(name).click();
  const tab = async (name) => {
    await page.getByText(name, { exact: true }).last().click();
    await page.waitForURL(
      "http://127.0.0.1:8090/" + (name === "Home" ? "" : name.toLowerCase()),
    );
    await page.waitForTimeout(400);
  };
  const see = (x) => page.getByText(x, { exact: false }).last().waitFor();
  const shot = async (name) => {
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name + " horizontal overflow",
    );
    if (!process.env.CORTEX_SCREENSHOTS) return;
    await page.waitForTimeout(450);
    await page.screenshot({ path: "docs/screens/" + name + ".png" });
  };
  const send = async (x, reply) => {
    await page.getByPlaceholder("Ask Cortex…").fill(x);
    await click("Send");
    await see(reply);
  };
  await see("Create project");
  await shot("start");
  await click("Create project");
  await page.getByPlaceholder("Project name").fill("Architecture");
  await click("Save project");
  await click("Continue conversation");
  await see("Session 1 ·");
  await shot("empty-chat");
  await send(
    "We have decided to use PostgreSQL.",
    "Confirmed · database: PostgreSQL",
  );
  await click("New conversation");
  await see("Session 2 ·");
  await send(
    "Let's explore MongoDB as an alternative.",
    "Proposed · database: MongoDB",
  );
  await send("Which database are we using?", "Current · database: PostgreSQL");
  await tab("Memory");
  await click("Inspect database MongoDB proposed");
  await see("Current decision");
  await shot("review");
  await click("Review later");
  await tab("Chat");
  await send(
    "We have officially decided to replace PostgreSQL with MongoDB because we need document flexibility.",
    "Confirmed · database: MongoDB",
  );
  await click("New conversation");
  await see("Session 3 ·");
  await send(
    "Which database are we using and why did we change?",
    "Previously · database: PostgreSQL",
  );
  await see("Current · database: MongoDB");
  await shot("chat");
  await click("2 memories used");
  await see("Evidence at response time");
  await shot("evidence");
  await click("Done");
  await tab("Memory");
  await click("Decisions");
  await shot("memory");
  await click("Inspect database MongoDB confirmed");
  await click("Edit");
  await page.getByPlaceholder("Corrected value").fill("SQLite");
  await click("Apply edit");
  await see("Correction saved");
  await tab("Chat");
  await click("New conversation");
  await see("Session 4 ·");
  await send("Which database?", "Current · database: SQLite");
  await click("Save");
  await button("Saved").waitFor();
  await tab("Library");
  await click("New note");
  await page
    .getByPlaceholder("Research note")
    .fill(
      "Storage experiments\nMeasure cold starts and memory growth across sessions.",
    );
  await click("Save note");
  await see("Storage experiments");
  await shot("library");
  await click("Open Current · database: SQLite");
  await click("View source");
  await see("Linked source");
  await tab("Home");
  await click("Load synthetic demo");
  await see("Synthetic · Session 8");
  await see("Previously · classifier: k-NN");
  await page
    .getByRole("button", { name: "History", exact: true })
    .first()
    .click();
  await click("Session 4");
  await see("Current · classifier: k-NN");
  await click("New conversation");
  await see("Synthetic · Session 9");
  await send(
    "Which method is currently selected?",
    "Current · classifier: SVM",
  );
  await tab("Home");
  await shot("home");
  await click("Evaluation");
  await see("Reader accuracy");
  await shot("evaluation");
  await click("Methodology");
  await see("Precision excludes");
  await click("D · Confirmation-aware Cortex");
  await see("Recorded outcome");
  await click("Done");
  await click("Settings");
  await click("Dark");
  await shot("settings");
  await click("Done");
  await shot("home-dark");
  await tab("Memory");
  await click("Decisions");
  await click("Inspect classifier SVM confirmed");
  await see("Decision timeline");
  await page
    .getByText("Decision timeline")
    .evaluate((el) => el.scrollIntoView({ block: "start" }));
  await shot("timeline");
  await click("Original source");
  await see("We switched from k-NN to SVM");
  await see("Linked source");
  await click("Dismiss");
  await click("New conversation");
  await see("Synthetic · Session 10");
  await send("Decision: split = 80/20", "Confirmed · split: 80/20");
  await send("Proposal: split = 70/30", "Proposed · split: 70/30");
  await send("Which split is confirmed?", "Current · split: 80/20");
  await tab("Memory");
  await click("Inspect split 70/30 proposed");
  await click("Accept change");
  await page
    .getByPlaceholder("Reason (optional)")
    .fill("We need more validation data");
  await click("Apply confirm");
  await see("Memory confirmed");
  await tab("Chat");
  await click("New conversation");
  await see("Session 11 ·");
  await send(
    "Which split is current and why did we change?",
    "Previously · split: 80/20",
  );
  await see("We need more validation data");
  await shot("chat-dark");
  await tab("Memory");
  await page.getByPlaceholder("Search memory").fill("split");
  await click("History");
  await see("70/30");
  await click("Filters");
  await click("Clear filters");
  await tab("Library");
  await click("Notes");
  await see("A place for the details.");
  await tab("Home");
  await page.goto("http://127.0.0.1:8090");
  await see("Induction Motor Fault Detection");
  await click("Continue conversation");
  await see("Current · split: 70/30");
  await tab("Home");
  await click("Settings");
  await click("Light");
  await click("Done");
  await click("Manage");
  await click("Reset demo");
  await click("Confirm");
  await click("Continue conversation");
  await see("Synthetic · Session 8");
  await tab("Home");
  await click("Manage Architecture");
  await click("Rename");
  await page.getByPlaceholder("Project name").fill("Storage research");
  await click("Save project");
  await see("Storage research");
  await click("Manage Storage research");
  await click("Archive");
  await click("Manage Storage research");
  await click("Restore");
  await see("Continue conversation");
  assert.deepEqual(errors, []);
  console.log("Expo browser lifecycle passed");
}
test()
  .catch(async (e) => {
    console.error(e);
    if (page)
      await page.screenshot({ path: "/private/tmp/cortex-failure.png" });
    if (page)
      console.error((await page.locator("body").innerText()).slice(-800));
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    web.kill();
    api.kill();
    fs.rmSync(tmp, { recursive: true, force: true });
  });
