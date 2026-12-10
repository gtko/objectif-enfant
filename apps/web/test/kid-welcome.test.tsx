import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api, ApiError, tokenStore } from "../src/data/api";
import { MISMATCH, Welcome } from "../src/pages/Welcome";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const setup = () => {
  const onLogged = vi.fn();
  render(<Welcome onLogged={onLogged} />);
  return onLogged;
};

describe("<Welcome>", () => {
  it("accueille avec Pépite, la marque et deux grandes cartes illustrées", () => {
    setup();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Objectif Enfant");
    expect(screen.getByText("Je suis un parent").closest("button")?.querySelector("img")).toBeTruthy();
    expect(screen.getByText("Je suis un enfant").closest("button")?.querySelector("img")).toBeTruthy();
  });

  it("appaire la tablette d'un enfant avec le code", async () => {
    const pair = vi.spyOn(api, "pair").mockResolvedValue({ token: "t-kid" });
    const onLogged = setup();
    fireEvent.click(screen.getByText("Je suis un enfant"));
    fireEvent.change(screen.getByPlaceholderText("••••••"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "C'est parti !" }));
    await waitFor(() => expect(onLogged).toHaveBeenCalled());
    expect(pair).toHaveBeenCalledWith("123456", "Navigateur");
    expect(tokenStore.get()).toBe("t-kid");
  });

  it("crée un compte parent puis revient à la connexion et au choix", async () => {
    const signup = vi.spyOn(api, "signup").mockResolvedValue({ token: "t-parent" });
    const onLogged = setup();
    fireEvent.click(screen.getByText("Je suis un parent"));
    fireEvent.click(screen.getByRole("button", { name: "Pas encore de compte ?" }));
    fireEvent.change(screen.getByLabelText("Ton prénom"), { target: { value: "Papa" } });
    fireEvent.change(screen.getByLabelText(/Nom de la famille/), { target: { value: "Famille Martin" } });
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "papa@exemple.fr" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "motdepasse" } });
    fireEvent.change(screen.getByLabelText("Confirmation"), { target: { value: "motdepase" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(screen.getByRole("alert").textContent).toBe(MISMATCH);
    expect(signup).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Confirmation"), { target: { value: "motdepasse" } });
    fireEvent.click(screen.getByRole("button", { name: "Créer mon compte" }));
    await waitFor(() => expect(onLogged).toHaveBeenCalled());
    expect(signup).toHaveBeenCalledWith({ email: "papa@exemple.fr", password: "motdepasse", name: "Papa", familyName: "Famille Martin" });
    fireEvent.click(screen.getByRole("button", { name: "Déjà un compte ?" }));
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "← Retour" }));
    expect(screen.getByText("Je suis un parent")).toBeTruthy();
  });

  it("affiche l'erreur de connexion, ou « Oups, réessaie »", async () => {
    const login = vi.spyOn(api, "login").mockRejectedValueOnce(new ApiError(401, "Mot de passe incorrect"));
    const onLogged = setup();
    fireEvent.click(screen.getByText("Je suis un parent"));
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "a@b.fr" } });
    fireEvent.change(screen.getByLabelText("Mot de passe"), { target: { value: "12345678" } });
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Mot de passe incorrect");
    login.mockRejectedValueOnce(new Error("réseau"));
    fireEvent.click(screen.getByRole("button", { name: "Se connecter" }));
    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Oups, réessaie"));
    expect(onLogged).not.toHaveBeenCalled();
  });
});
