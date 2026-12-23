// « Rouvrir la journée » : le bouton du tableau de bord parent une fois la journée validée.
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { child, dailyFamily, makeCtx } from "./parent-fixtures";

const m = vi.hoisted(() => ({ reopenDay: vi.fn() }));
vi.mock("../src/data/api", () => ({ api: m, assetUrl: (u: string | null) => u }));
const { ReopenDay, reopenedText } = await import("../src/pages/ReopenDay");

afterEach(cleanup);

describe("<ReopenDay>", () => {
  it("demande confirmation, rouvre la journée et le dit", async () => {
    const ctx = makeCtx({ family: dailyFamily, children: [child()] });
    m.reopenDay.mockResolvedValueOnce({ reopened: ["c1"], spent: [] }).mockRejectedValueOnce(new Error("non"));
    render(<ReopenDay ctx={ctx} />);
    const button = screen.getByRole("button", { name: "Rouvrir la journée" }) as HTMLButtonElement;
    window.confirm = vi.fn(() => false);
    fireEvent.click(button);
    expect(m.reopenDay).not.toHaveBeenCalled();
    window.confirm = vi.fn(() => true);
    fireEvent.click(button);
    await waitFor(() => expect(ctx.toast).toHaveBeenCalledWith("Journée rouverte"));
    expect(ctx.reload).toHaveBeenCalled();
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);
    await waitFor(() => expect(ctx.fail).toHaveBeenCalled());
  });

  it("nomme les enfants qui ont déjà dépensé leurs points", () => {
    const kids = [{ id: "c1", name: "Léo" }, { id: "c2", name: "Mia" }];
    expect(reopenedText({ reopened: ["c1"], spent: ["c2"] }, kids)).toBe("Journée rouverte. Points déjà dépensés, journée gardée : Mia");
    expect(reopenedText({ reopened: [], spent: ["zz"] }, kids)).toBe("Points déjà dépensés, journée gardée : ?");
    expect(reopenedText({ reopened: [], spent: [] }, kids)).toBe("Aucune journée à rouvrir");
  });
});
