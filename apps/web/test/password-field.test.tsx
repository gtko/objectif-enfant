import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PasswordField } from "../src/ui/PasswordField";

afterEach(cleanup);

describe("<PasswordField>", () => {
  it("masque la saisie par défaut et l'affiche à la demande", () => {
    const onChange = vi.fn();
    render(<PasswordField label="Mot de passe" hint="8 caractères minimum" autoComplete="new-password" minLength={8} required value="secret" onChange={onChange} />);
    const input = screen.getByLabelText("Mot de passe") as HTMLInputElement;
    expect([input.type, input.autocomplete, input.minLength, input.required]).toEqual(["password", "new-password", 8, true]);
    expect(screen.getByText("8 caractères minimum")).toBeTruthy();
    const toggle = screen.getByRole("button", { name: "Afficher" });
    expect(toggle.getAttribute("type")).toBe("button");
    fireEvent.click(toggle);
    expect(input.type).toBe("text");
    expect(screen.getByRole("button", { name: "Masquer" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Masquer" }));
    expect(input.type).toBe("password");
    fireEvent.change(input, { target: { value: "secret2" } });
    expect(onChange).toHaveBeenCalledWith("secret2");
  });

  it("se passe d'indication", () => {
    const { container } = render(<PasswordField label="Mot de passe actuel" autoComplete="current-password" value="" onChange={() => undefined} />);
    expect(container.querySelector(".hint")).toBeNull();
    expect((screen.getByLabelText("Mot de passe actuel") as HTMLInputElement).autocomplete).toBe("current-password");
  });
});
