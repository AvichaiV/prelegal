import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as authClient from "@/services/auth/authClient";
import * as documentsClient from "@/services/documents/documentsClient";
import { AuthGate } from "../AuthGate";

const ALICE = {
  id: 1,
  email: "alice@example.com",
  name: "Alice Smith",
  created_at: "2026-12-24 10:00:00",
};

describe("AuthGate and AuthScreen", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(documentsClient, "listDocuments").mockResolvedValue([]);
  });

  it("shows AuthScreen when unauthenticated, signs up, enters workspace, and signs out", async () => {
    const user = userEvent.setup();
    vi.spyOn(authClient, "fetchCurrentUser").mockResolvedValue(null);
    const signUpSpy = vi.spyOn(authClient, "signUp").mockResolvedValue(ALICE);
    const signOutSpy = vi
      .spyOn(authClient, "signOut")
      .mockResolvedValue(undefined);

    render(<AuthGate />);

    // Renders Sign In screen by default
    expect(
      await screen.findByRole("button", { name: "Create Account" })
    ).toBeInTheDocument();

    // Switch to Create Account
    await user.click(screen.getByRole("button", { name: "Create Account" }));
    await user.type(screen.getByLabelText("Full Name"), "Alice Smith");
    await user.type(screen.getByLabelText("Email Address"), "alice@example.com");
    await user.type(screen.getByLabelText("Password"), "strongpassword123");

    const submitButtons = screen.getAllByRole("button", {
      name: "Create Account",
    });
    await user.click(submitButtons[submitButtons.length - 1]);

    expect(signUpSpy).toHaveBeenCalledWith({
      email: "alice@example.com",
      password: "strongpassword123",
      name: "Alice Smith",
    });

    // Enters workspace after signup
    expect(
      await screen.findByRole("heading", { name: "Choose a Legal Agreement" })
    ).toBeInTheDocument();

    // Sign out returns to AuthScreen
    await user.click(screen.getByRole("button", { name: /sign out/i }));
    expect(signOutSpy).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByLabelText("Email Address")
    ).toBeInTheDocument();
  });

  it("surfaces server authentication errors on Sign In", async () => {
    const user = userEvent.setup();
    vi.spyOn(authClient, "fetchCurrentUser").mockResolvedValue(null);
    vi.spyOn(authClient, "signIn").mockRejectedValue(
      new Error("Invalid email or password")
    );

    render(<AuthGate />);

    await user.type(
      await screen.findByLabelText("Email Address"),
      "alice@example.com"
    );
    await user.type(screen.getByLabelText("Password"), "wrongpass");
    const signInButtons = screen.getAllByRole("button", { name: "Sign In" });
    await user.click(signInButtons[signInButtons.length - 1]);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password"
    );
  });
});
