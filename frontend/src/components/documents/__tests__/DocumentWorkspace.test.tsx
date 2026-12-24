import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseLegalTemplate } from "@/domain/documents/parser";
import { getDocumentDefinition } from "@/domain/documents/registry";
import * as chatClient from "@/services/chat/chatClient";
import * as documentsClient from "@/services/documents/documentsClient";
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

const TEST_USER = {
  id: 1,
  email: "alice@example.com",
  name: "Alice Smith",
  created_at: "2026-12-24 10:00:00",
};

describe("DocumentWorkspace multi-document integration", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    templateClient.clearTemplateCache();
    vi.spyOn(documentsClient, "listDocuments").mockResolvedValue([]);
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

    await user.type(input, "Provider is CloudCo, Customer is Buyer Inc, Delaware law.");
    await user.click(screen.getByRole("button", { name: /^send$/i }));

    expect(await within(preview).findByText("CloudCo")).toBeInTheDocument();
    expect(within(preview).getByText("Buyer Inc")).toBeInTheDocument();
    expect(within(preview).getByText("API integration")).toBeInTheDocument();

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

    await user.click(screen.getByRole("button", { name: "Manual Form" }));
    await user.type(
      screen.getByLabelText("Subscription Period"),
      "12 months"
    );
    expect(within(preview).getByText("12 months")).toBeInTheDocument();
  });

  it("saves, reopens, and deletes user documents via My Documents drawer", async () => {
    const user = userEvent.setup();
    const createSpy = vi
      .spyOn(documentsClient, "createDocument")
      .mockResolvedValue({
        id: 42,
        document_type: "csa",
        title: "CloudCo Master CSA",
        created_at: "2026-12-24 12:00:00",
        updated_at: "2026-12-24 12:00:00",
        values: {
          fields: { subscriptionPeriod: "12 months" },
          party1: { company: "CloudCo" },
        },
        messages: [],
      });
    const listSpy = vi.spyOn(documentsClient, "listDocuments").mockResolvedValue([
      {
        id: 42,
        document_type: "csa",
        title: "CloudCo Master CSA",
        created_at: "2026-12-24 12:00:00",
        updated_at: "2026-12-24 12:00:00",
      },
    ]);
    const getSpy = vi.spyOn(documentsClient, "getDocument").mockResolvedValue({
      id: 42,
      document_type: "csa",
      title: "CloudCo Master CSA",
      created_at: "2026-12-24 12:00:00",
      updated_at: "2026-12-24 12:00:00",
      values: {
        fields: { subscriptionPeriod: "24 months" },
        party1: { company: "CloudCo" },
      },
      messages: [
        { role: "user", content: "Make it 24 months" },
        { role: "assistant", content: "Updated to 24 months." },
      ],
    });
    const deleteSpy = vi
      .spyOn(documentsClient, "deleteDocument")
      .mockResolvedValue(undefined);

    render(<DocumentWorkspace user={TEST_USER} onSignOut={vi.fn()} />);

    await user.click(
      screen.getByRole("button", { name: /Cloud Service Agreement \(CSA\)/i })
    );
    await screen.findByRole("region", { name: "Live Preview" });

    const titleInput = screen.getByLabelText("Document Title:");
    await user.type(titleInput, "CloudCo Master CSA");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    expect(createSpy).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByRole("button", { name: /^saved$/i })
    ).toBeInTheDocument();

    // Open My Documents drawer, reopen saved doc, then delete it
    await user.click(screen.getByRole("button", { name: /my documents/i }));
    expect(listSpy).toHaveBeenCalled();

    const drawer = screen.getByRole("dialog", { name: "My Documents" });
    await user.click(
      within(drawer).getByRole("button", { name: /^CloudCo Master CSA/i })
    );
    expect(getSpy).toHaveBeenCalledWith(42, expect.any(AbortSignal));
    expect(await screen.findByText("Updated to 24 months.")).toBeInTheDocument();

    // Reopen drawer and delete with inline 2-step confirm
    await user.click(screen.getByRole("button", { name: /my documents/i }));
    const drawer2 = screen.getByRole("dialog", { name: "My Documents" });
    await user.click(
      within(drawer2).getByRole("button", {
        name: "Delete CloudCo Master CSA",
      })
    );
    await user.click(within(drawer2).getByRole("button", { name: "Confirm" }));
    expect(deleteSpy).toHaveBeenCalledWith(42);
  });
});
