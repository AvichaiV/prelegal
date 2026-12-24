import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLegalTemplate } from "@/domain/documents/parser";
import { getDocumentDefinition } from "@/domain/documents/registry";
import * as chatClient from "@/services/chat/chatClient";
import * as templateClient from "@/services/templates/templateClient";
import { DocumentWorkspace } from "../DocumentWorkspace";

const SAMPLE_CSA_TERMS = parseLegalTemplate(
  `# Cloud Service Agreement

1. <span class="header_2">Service</span>
    1. <span class="header_3">Access.</span> <span class="coverpage_link">Provider</span> will provide the service to <span class="coverpage_link">Customer</span> under <span class="keyterms_link">Governing Law</span>.`,
  getDocumentDefinition("csa")
);

const SAMPLE_PSA_TERMS = parseLegalTemplate(
  `# Professional Services Agreement

1. <span class="header_2">Services</span>
    1. <span class="header_3">Deliverables.</span> <span class="keyterms_link">Provider</span> will deliver <span class="sow_link">Deliverables</span> to <span class="keyterms_link">Customer</span>.`,
  getDocumentDefinition("psa")
);

describe("DocumentWorkspace multi-document integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    templateClient.clearTemplateCache();
    vi.spyOn(templateClient, "fetchParsedTemplate").mockImplementation(
      async (docDef) => {
        if (docDef.id === "psa") return SAMPLE_PSA_TERMS;
        return SAMPLE_CSA_TERMS;
      }
    );
  });

  it("starts unselected with 11-document catalog and loads preview on card click", async () => {
    const user = userEvent.setup();
    render(<DocumentWorkspace />);

    expect(
      screen.getByRole("heading", { name: "Choose a Legal Agreement" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Manual Form" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /download pdf/i })
    ).toBeDisabled();

    await user.click(
      screen.getByRole("button", { name: /Cloud Service Agreement \(CSA\)/i })
    );

    const preview = await screen.findByRole("region", { name: "Live Preview" });
    expect(
      within(preview).getByRole("heading", {
        name: "Cloud Service Agreement (CSA)",
      })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Manual Form" })).toBeEnabled();
    expect(screen.getByRole("button", { name: /download pdf/i })).toBeEnabled();
  });

  it("auto-selects document via AI chat, carries over parties on switch, and shows unsupported suggestion button", async () => {
    const user = userEvent.setup();
    vi.spyOn(chatClient, "sendChatMessage")
      .mockResolvedValueOnce({
        assistant_message:
          "We cannot generate a freelance employment contract, but a Professional Services Agreement (PSA) is the closest match.",
        document_type: null,
        suggested_document_type: "psa",
        updates: {},
      })
      .mockResolvedValueOnce({
        assistant_message: "Updated Provider to CloudCo and Customer to Buyer Inc.",
        document_type: "psa",
        suggested_document_type: null,
        updates: {
          fields: {
            deliverables: "API integration",
            governingLaw: "Delaware",
          },
          party1: { company: "CloudCo" },
          party2: { company: "Buyer Inc" },
        },
      });

    render(<DocumentWorkspace />);

    // 1. Ask for an unsupported document -> renders one-click suggestion chip
    const input = screen.getByLabelText("Message the AI drafting assistant");
    await user.type(input, "Draft an employment contract");
    await user.click(screen.getByRole("button", { name: /^send$/i }));

    const suggestionBtn = await screen.findByRole("button", {
      name: /Draft Professional Services Agreement/i,
    });
    await user.click(suggestionBtn);

    const preview = await screen.findByRole("region", { name: "Live Preview" });
    expect(
      within(preview).getByRole("heading", {
        name: "Professional Services Agreement (PSA)",
      })
    ).toBeInTheDocument();

    // 2. Populate PSA fields via AI chat
    await user.type(input, "Provider is CloudCo, Customer is Buyer Inc, Delaware law.");
    await user.click(screen.getByRole("button", { name: /^send$/i }));

    expect(await within(preview).findByText("CloudCo")).toBeInTheDocument();
    expect(within(preview).getByText("Buyer Inc")).toBeInTheDocument();
    expect(within(preview).getByText("API integration")).toBeInTheDocument();

    // 3. Switch to CSA via header selector -> keeps chat history & carries over parties!
    await user.selectOptions(screen.getByLabelText("Document type"), "csa");

    expect(
      await within(preview).findByRole("heading", {
        name: "Cloud Service Agreement (CSA)",
      })
    ).toBeInTheDocument();
    expect(within(preview).getByText("CloudCo")).toBeInTheDocument();
    expect(within(preview).getByText("Buyer Inc")).toBeInTheDocument();
    expect(
      screen.getByText("Updated Provider to CloudCo and Customer to Buyer Inc.")
    ).toBeInTheDocument();

    // 4. Manual Form works for generic documents (CSA)
    await user.click(screen.getByRole("button", { name: "Manual Form" }));
    await user.type(
      screen.getByLabelText("Subscription Period"),
      "12 months"
    );
    expect(within(preview).getByText("12 months")).toBeInTheDocument();
  });
});
