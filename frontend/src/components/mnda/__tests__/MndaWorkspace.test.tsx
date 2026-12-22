import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { parseStandardTerms } from "@/domain/mnda/parser";
import * as markdownExporter from "@/services/export/markdownExporter";
import * as pdfExporter from "@/services/export/pdfExporter";
import { MndaWorkspace } from "../MndaWorkspace";

const SAMPLE_STANDARD_TERMS = parseStandardTerms(
  `# Standard Terms

1. **Introduction**. Applies to <span class="coverpage_link">Purpose</span> under “**MNDA**”.

2. **Term**. Starts on <span class="coverpage_link">Effective Date</span> for <span class="coverpage_link">MNDA Term</span> and <span class="coverpage_link">Term of Confidentiality</span>.

Common Paper Mutual Non-Disclosure Agreement [Version 1.1](https://commonpaper.com/standards/mutual-nda/1.1/) free to use under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).`
);

describe("MndaWorkspace component integration", () => {
  it("updates live preview as user fills form fields and toggles term options", async () => {
    const user = userEvent.setup();
    render(<MndaWorkspace standardTerms={SAMPLE_STANDARD_TERMS} />);

    const preview = screen.getByRole("region", { name: "Live Preview" });

    // Edit Purpose
    const purposeInput = screen.getByLabelText("Purpose");
    await user.clear(purposeInput);
    await user.type(purposeInput, "Exploring a joint AI partnership.");
    expect(
      within(preview).getByText("Exploring a joint AI partnership.")
    ).toBeInTheDocument();

    // Edit Governing Law and Jurisdiction
    await user.type(screen.getByLabelText("Governing Law (State)"), "Delaware");
    await user.type(
      screen.getByLabelText("Jurisdiction (City/County & State)"),
      "New Castle County, Delaware"
    );
    expect(
      within(preview).getByText("Governing Law: Delaware")
    ).toBeInTheDocument();
    expect(
      within(preview).getByText("Jurisdiction: New Castle County, Delaware")
    ).toBeInTheDocument();
    expect(screen.getByText("Ready to download")).toBeInTheDocument();

    // Backspace and retype MNDA Term years cleanly, then blur
    const mndaYearsInput = screen.getByLabelText("MNDA term in years");
    await user.clear(mndaYearsInput);
    await user.type(mndaYearsInput, "5");
    await user.tab();
    expect(
      within(preview).getByText("Expires 5 years from Effective Date.")
    ).toBeInTheDocument();

    // Switch Term of Confidentiality to In perpetuity
    await user.click(screen.getByLabelText("In perpetuity."));
    expect(within(preview).getByText("In perpetuity.")).toBeInTheDocument();

    // Party 1 & Party 2 details appear in signature table via semantic group queries
    const party1Group = screen.getByRole("group", { name: "Party 1" });
    const party2Group = screen.getByRole("group", { name: "Party 2" });
    await user.type(within(party1Group).getByLabelText("Company"), "Acme Corp");
    await user.type(within(party2Group).getByLabelText("Company"), "Beta LLC");
    expect(within(preview).getByText("Acme Corp")).toBeInTheDocument();
    expect(within(preview).getByText("Beta LLC")).toBeInTheDocument();
  });

  it("clamps both upper and lower out-of-range years on blur", async () => {
    const user = userEvent.setup();
    render(<MndaWorkspace standardTerms={SAMPLE_STANDARD_TERMS} />);

    const preview = screen.getByRole("region", { name: "Live Preview" });
    const mndaYearsInput = screen.getByLabelText("MNDA term in years");

    await user.clear(mndaYearsInput);
    await user.type(mndaYearsInput, "150");
    await user.tab();
    expect(mndaYearsInput).toHaveValue(99);
    expect(
      within(preview).getByText("Expires 99 years from Effective Date.")
    ).toBeInTheDocument();

    await user.clear(mndaYearsInput);
    await user.tab();
    expect(mndaYearsInput).toHaveValue(1);
    expect(
      within(preview).getByText("Expires 1 year from Effective Date.")
    ).toBeInTheDocument();
  });

  it("handles reset for untouched forms, cancelled confirms, and confirmed resets", async () => {
    const user = userEvent.setup();
    const confirmSpy = vi.spyOn(window, "confirm");

    render(<MndaWorkspace standardTerms={SAMPLE_STANDARD_TERMS} />);

    // Untouched form resets without confirmation prompt
    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(confirmSpy).not.toHaveBeenCalled();

    // Dirty form preserves edits when confirm returns false
    const govLawInput = screen.getByLabelText("Governing Law (State)");
    await user.type(govLawInput, "New York");
    confirmSpy.mockReturnValueOnce(false);
    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(govLawInput).toHaveValue("New York");

    // Dirty form resets when confirm returns true
    confirmSpy.mockReturnValueOnce(true);
    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(confirmSpy).toHaveBeenCalledTimes(2);
    expect(govLawInput).toHaveValue("");
  });

  it("passes composed doc and filename to exporters and surfaces errors for both PDF and Markdown", async () => {
    const user = userEvent.setup();
    const mdSpy = vi
      .spyOn(markdownExporter, "downloadMndaMarkdown")
      .mockImplementationOnce(() => {})
      .mockImplementationOnce(() => {
        throw new Error("Blob blocked");
      });
    const pdfSpy = vi
      .spyOn(pdfExporter, "downloadMndaPdf")
      .mockRejectedValue(new Error("PDF generation failed"));

    render(<MndaWorkspace standardTerms={SAMPLE_STANDARD_TERMS} />);

    const party1Group = screen.getByRole("group", { name: "Party 1" });
    await user.type(within(party1Group).getByLabelText("Company"), "Acme Corp");

    // Successful Markdown export
    await user.click(screen.getByRole("button", { name: /download \.md/i }));
    expect(mdSpy).toHaveBeenCalledTimes(1);
    expect(mdSpy.mock.calls[0]?.[1]).toContain("mutual-nda-acme-corp");

    // Failing Markdown export surfaces alert
    await user.click(screen.getByRole("button", { name: /download \.md/i }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Could not download Markdown: Blob blocked"
    );

    // Failing PDF export replaces alert and can be dismissed
    await user.click(screen.getByRole("button", { name: /download pdf/i }));
    expect(pdfSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not generate PDF: PDF generation failed"
    );

    await user.click(screen.getByRole("button", { name: "Dismiss error" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("switches active view in SplitPane mobile controls", async () => {
    const user = userEvent.setup();
    render(<MndaWorkspace standardTerms={SAMPLE_STANDARD_TERMS} />);

    const detailsBtn = screen.getByRole("button", { name: "Agreement Details" });
    const previewBtn = screen.getByRole("button", { name: "Live Preview" });

    expect(detailsBtn).toHaveAttribute("aria-pressed", "true");
    expect(previewBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(previewBtn);
    expect(detailsBtn).toHaveAttribute("aria-pressed", "false");
    expect(previewBtn).toHaveAttribute("aria-pressed", "true");
  });
});
