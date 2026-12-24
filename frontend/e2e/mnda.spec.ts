import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test, type Download, type Page } from "@playwright/test";

const TEMPLATES_DIR = path.resolve(__dirname, "..", "..", "templates");

async function mockTemplateApi(page: Page): Promise<void> {
  await page.route("**/api/templates/*", async (route) => {
    const url = new URL(route.request().url());
    const filename = decodeURIComponent(url.pathname.split("/").pop() ?? "");
    const content = await readFile(path.join(TEMPLATES_DIR, filename), "utf-8");
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        entry: { name: filename, description: "", filename },
        content,
      }),
    });
  });
}

async function readDownloadBuffer(download: Download): Promise<Buffer> {
  const filePath = await download.path();
  if (!filePath) {
    throw new Error("Expected Playwright download to provide a local path.");
  }
  return readFile(filePath);
}

test.describe("Prelegal Multi-Document Creator E2E", () => {
  test("handles unsupported request suggestion, AI Chat CSA drafting, and switching documents with party carryover", async ({
    page,
  }) => {
    await mockTemplateApi(page);

    let turn = 0;
    await page.route("**/api/chat", async (route) => {
      turn += 1;
      if (turn === 1) {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            assistant_message:
              "We cannot generate an employment contract, but a Professional Services Agreement (PSA) is the closest match.",
            document_type: null,
            suggested_document_type: "psa",
            updates: {},
          }),
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          assistant_message:
            "Updated CloudCo and Buyer Inc on your Cloud Service Agreement.",
          document_type: "csa",
          suggested_document_type: null,
          updates: {
            fields: {
              effectiveDate: "2026-12-24",
              subscriptionPeriod: "12 months",
              governingLaw: "Delaware",
              chosenCourts: "New Castle County, Delaware",
            },
            party1: { company: "CloudCo", printName: "Alice Smith", title: "CEO" },
            party2: { company: "Buyer Inc", printName: "Bob Jones", title: "CTO" },
          },
        }),
      });
    });

    await page.goto("/");

    // Starts unselected with 11-document catalog
    await expect(
      page.getByRole("heading", { name: "Choose a Legal Agreement" })
    ).toBeVisible();

    // Ask for unsupported doc -> suggestion chip appears
    const chatInput = page.getByLabel("Message the AI drafting assistant");
    await chatInput.fill("Can you write an employment contract?");
    await page.getByRole("button", { name: /^send$/i }).click();

    await expect(
      page.getByRole("button", {
        name: /Draft Professional Services Agreement/i,
      })
    ).toBeVisible();

    // Ask for a CSA -> auto-selects CSA and populates live preview
    await chatInput.fill(
      "Actually let's do a Cloud Service Agreement between CloudCo and Buyer Inc under Delaware law."
    );
    await page.getByRole("button", { name: /^send$/i }).click();

    const preview = page.getByRole("region", { name: "Live Preview" });
    await expect(
      preview.getByRole("heading", {
        name: "Cloud Service Agreement (CSA)",
        exact: true,
      })
    ).toBeVisible();
    await expect(page.getByText("Ready to download")).toBeVisible();
    await expect(preview.getByText("12 months")).toBeVisible();
    await expect(preview.getByText("CloudCo")).toBeVisible();
    await expect(preview.getByText("Buyer Inc")).toBeVisible();

    // Switch to Pilot Agreement -> keeps chat history and carries over parties
    await page.getByLabel("Document type").selectOption("pilot");
    await expect(
      preview.getByRole("heading", {
        name: "Pilot Agreement",
        level: 1,
        exact: true,
      })
    ).toBeVisible();
    await expect(preview.getByText("CloudCo")).toBeVisible();
    await expect(preview.getByText("Buyer Inc")).toBeVisible();
  });

  test("selects Mutual NDA from catalog, fills manual form, and downloads valid .md and .pdf files", async ({
    page,
  }) => {
    await mockTemplateApi(page);
    await page.goto("/");

    await page
      .getByRole("button", { name: /Mutual Non-Disclosure Agreement/i })
      .click();

    await page.getByRole("button", { name: "Manual Form" }).click();

    const preview = page.getByRole("region", { name: "Live Preview" });
    await expect(
      preview.getByRole("heading", {
        name: "Mutual Non-Disclosure Agreement",
        exact: true,
      })
    ).toBeVisible();
    await expect(
      preview.getByRole("heading", { name: "Standard Terms" })
    ).toBeVisible();

    // Fill key business terms
    await page
      .getByLabel("Purpose")
      .fill("Evaluating a strategic technology partnership.");
    await page
      .getByLabel("Effective Date", { exact: true })
      .fill("2026-12-22");
    await page.getByLabel("MNDA term in years").fill("3");
    await page.getByLabel("In perpetuity.").check();
    await page.getByLabel("Governing Law (State)").fill("Delaware");
    await page
      .getByLabel("Jurisdiction (City/County & State)")
      .fill("New Castle County, Delaware");

    const party1 = page.getByRole("group", { name: "Party 1" });
    await party1.getByLabel("Company").fill("Acme Corp");
    await party1.getByLabel("Print Name").fill("Alice Smith");
    await party1.getByLabel("Title").fill("CEO");
    await party1.getByLabel(/Notice Address/).fill("legal@acme.com");

    const party2 = page.getByRole("group", { name: "Party 2" });
    await party2.getByLabel("Company").fill("Beta LLC");
    await party2.getByLabel("Print Name").fill("Bob Jones");
    await party2.getByLabel("Title").fill("CTO");
    await party2.getByLabel(/Notice Address/).fill("legal@beta.io");

    await expect(page.getByText("Ready to download")).toBeVisible();

    // Verify Markdown download
    const [mdDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /download \.md/i }).click(),
    ]);
    expect(mdDownload.suggestedFilename()).toBe(
      "mutual-nda-acme-corp-beta-llc-2026-12-22.md"
    );
    const mdContent = (await readDownloadBuffer(mdDownload)).toString("utf-8");
    expect(mdContent).toContain("Evaluating a strategic technology partnership.");
    expect(mdContent).toContain("| Company | Acme Corp | Beta LLC |");
    expect(mdContent).toContain("CC BY 4.0");

    // Verify PDF download
    const [pdfDownload] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: /download pdf/i }).click(),
    ]);
    expect(pdfDownload.suggestedFilename()).toBe(
      "mutual-nda-acme-corp-beta-llc-2026-12-22.pdf"
    );
    const pdfBytes = await readDownloadBuffer(pdfDownload);
    expect(pdfBytes.byteLength).toBeGreaterThan(2000);
    const pdfText = pdfBytes.toString("latin1");
    expect(pdfText.slice(0, 5)).toBe("%PDF-");
    expect(pdfText).toContain("Acme Corp");
    expect(pdfText).toContain("Beta LLC");
    expect(pdfText).toContain("https://creativecommons.org/licenses/by/4.0/");
  });

  test("toggles between Agreement Details and Templates on mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const detailsBtn = page.getByRole("button", { name: "Agreement Details" });
    const templatesBtn = page.getByRole("button", { name: "Templates" });
    const detailsRegion = page.getByRole("region", {
      name: "Agreement Details",
    });
    const templatesRegion = page.getByRole("region", { name: "Templates" });

    await expect(detailsBtn).toHaveAttribute("aria-pressed", "true");
    await expect(templatesBtn).toHaveAttribute("aria-pressed", "false");
    await expect(detailsRegion).toBeVisible();
    await expect(templatesRegion).toBeHidden();

    await templatesBtn.click();
    await expect(detailsBtn).toHaveAttribute("aria-pressed", "false");
    await expect(templatesBtn).toHaveAttribute("aria-pressed", "true");
    await expect(detailsRegion).toBeHidden();
    await expect(templatesRegion).toBeVisible();
  });
});
