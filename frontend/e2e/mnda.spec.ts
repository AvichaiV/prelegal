import { readFile } from "node:fs/promises";
import { expect, test, type Download } from "@playwright/test";

async function readDownloadBuffer(download: Download): Promise<Buffer> {
  const filePath = await download.path();
  if (!filePath) {
    throw new Error("Expected Playwright download to provide a local path.");
  }
  return readFile(filePath);
}

test.describe("Mutual NDA Creator E2E", () => {
  test("populates Mutual NDA via AI Chat and reflects updates in preview and Manual Form", async ({
    page,
  }) => {
    await page.route("**/api/chat", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          assistant_message:
            "I updated the agreement for Acme Corp and Beta LLC under Delaware law.",
          updates: {
            purpose: "Evaluating a joint AI partnership.",
            effectiveDate: "2026-12-24",
            mndaTerm: { kind: "expires", years: 2 },
            confidentialityTerm: { kind: "perpetuity" },
            governingLaw: "Delaware",
            jurisdiction: "New Castle County, Delaware",
            party1: { company: "Acme Corp", printName: "Alice Smith", title: "CEO" },
            party2: { company: "Beta LLC", printName: "Bob Jones", title: "CTO" },
          },
        }),
      });
    });

    await page.goto("/");

    await expect(
      page.getByText(/I can help you draft your Mutual NDA/i)
    ).toBeVisible();

    const chatInput = page.getByLabel("Message the AI drafting assistant");
    await chatInput.fill(
      "Draft a 2-year Mutual NDA between Acme Corp and Beta LLC under Delaware law."
    );
    await page.getByRole("button", { name: /^send$/i }).click();

    await expect(
      page.getByText(
        "I updated the agreement for Acme Corp and Beta LLC under Delaware law."
      )
    ).toBeVisible();

    const preview = page.getByRole("region", { name: "Live Preview" });
    await expect(page.getByText("Ready to download")).toBeVisible();
    await expect(
      preview.getByText("Evaluating a joint AI partnership.")
    ).toBeVisible();
    await expect(
      preview.getByText("Expires 2 years from Effective Date.")
    ).toBeVisible();
    await expect(preview.getByText("In perpetuity.")).toBeVisible();
    await expect(preview.getByText("Governing Law: Delaware")).toBeVisible();
    await expect(preview.getByText("Acme Corp")).toBeVisible();
    await expect(preview.getByText("Beta LLC")).toBeVisible();

    await page.getByRole("button", { name: "Manual Form" }).click();
    await expect(page.getByLabel("Governing Law (State)")).toHaveValue(
      "Delaware"
    );
  });

  test("fills out manual form, updates live preview, and downloads valid .md and .pdf files", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Prelegal" })
    ).toBeVisible();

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
    await page
      .getByLabel("MNDA Modifications")
      .fill("Section 6(b) return/destruction window is 15 days.");

    // Fill Party 1 & Party 2 using semantic fieldset groups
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

    // Verify live preview updates across all filled fields
    await expect(page.getByText("Ready to download")).toBeVisible();
    await expect(
      preview.getByText("Evaluating a strategic technology partnership.")
    ).toBeVisible();
    await expect(preview.getByText("December 22, 2026").first()).toBeVisible();
    await expect(
      preview.getByText("Expires 3 years from Effective Date.")
    ).toBeVisible();
    await expect(preview.getByText("In perpetuity.")).toBeVisible();
    await expect(preview.getByText("Governing Law: Delaware")).toBeVisible();
    await expect(
      preview.getByText("Jurisdiction: New Castle County, Delaware")
    ).toBeVisible();
    await expect(
      preview.getByText("Section 6(b) return/destruction window is 15 days.")
    ).toBeVisible();
    await expect(preview.getByText("Acme Corp")).toBeVisible();
    await expect(preview.getByText("Alice Smith")).toBeVisible();
    await expect(preview.getByText("legal@acme.com")).toBeVisible();
    await expect(preview.getByText("Beta LLC")).toBeVisible();
    await expect(preview.getByText("Bob Jones")).toBeVisible();
    await expect(preview.getByText("legal@beta.io")).toBeVisible();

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
    expect(mdContent).toContain("December 22, 2026");
    expect(mdContent).toContain("Expires 3 years from Effective Date.");
    expect(mdContent).toContain("Governing Law: Delaware");
    expect(mdContent).toContain("Jurisdiction: New Castle County, Delaware");
    expect(mdContent).toContain(
      "Section 6(b) return/destruction window is 15 days."
    );
    expect(mdContent).toContain("| Company | Acme Corp | Beta LLC |");
    expect(mdContent).toContain("| Print Name | Alice Smith | Bob Jones |");
    expect(mdContent).toContain("| Notice Address | legal@acme.com | legal@beta.io |");
    expect(mdContent).toContain("# Standard Terms");
    expect(mdContent).toContain("CC BY 4.0");

    // Verify PDF download (jsPDF outputs uncompressed streams by default)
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
    expect(pdfText).toContain("Delaware");
    expect(pdfText).toContain("Standard Terms");
    expect(pdfText).toContain("https://creativecommons.org/licenses/by/4.0/");
  });

  test("toggles between Agreement Details and Live Preview on mobile viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    const detailsBtn = page.getByRole("button", { name: "Agreement Details" });
    const previewBtn = page.getByRole("button", { name: "Live Preview" });
    const detailsRegion = page.getByRole("region", {
      name: "Agreement Details",
    });
    const previewRegion = page.getByRole("region", { name: "Live Preview" });

    await expect(detailsBtn).toHaveAttribute("aria-pressed", "true");
    await expect(previewBtn).toHaveAttribute("aria-pressed", "false");
    await expect(detailsRegion).toBeVisible();
    await expect(previewRegion).toBeHidden();

    await previewBtn.click();
    await expect(detailsBtn).toHaveAttribute("aria-pressed", "false");
    await expect(previewBtn).toHaveAttribute("aria-pressed", "true");
    await expect(detailsRegion).toBeHidden();
    await expect(previewRegion).toBeVisible();

    await detailsBtn.click();
    await expect(detailsBtn).toHaveAttribute("aria-pressed", "true");
    await expect(previewBtn).toHaveAttribute("aria-pressed", "false");
    await expect(detailsRegion).toBeVisible();
    await expect(previewRegion).toBeHidden();
  });
});
