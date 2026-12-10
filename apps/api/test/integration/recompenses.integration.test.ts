/** Récompenses sur le vrai Worker : achat refusé sans assez de points, achat, remboursement unique, images dans R2. */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { app } from "../../src/app";
import { familyWithChild, startHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(() => h.dispose());

async function kidWithWallet(): Promise<{ parent: string; kid: string; childId: string }> {
  const { parent, childId } = await familyWithChild(h, "Rex");
  await h.call("/family/settle-now", { token: parent, body: {} });
  const { json: code } = await h.call(`/children/${childId}/pairing-code`, { token: parent, body: {} });
  const pair = await h.call("/auth/pair", { body: { code: code.code, deviceName: "Tablette" } });
  return { parent, kid: pair.json.token as string, childId };
}

describe("récompenses", () => {
  it("achète une récompense abordable et refuse une trop chère", async () => {
    const { kid } = await kidWithWallet();
    const home = await h.call("/kid", { token: kid });
    expect(home.json.child.wallet).toBe(50);
    const robux = home.json.rewards.find((r: any) => r.title.includes("Robux"));
    expect((await h.call(`/kid/buy/${robux.id}`, { token: kid, body: {} })).status).toBe(409);
    const cheap = home.json.rewards.find((r: any) => r.costPoints <= 50);
    const buy = await h.call(`/kid/buy/${cheap.id}`, { token: kid, body: {} });
    expect(buy.status).toBe(201);
    expect(buy.json.child.wallet).toBe(50 - cheap.costPoints);
  });

  it("deux annulations simultanées ne remboursent qu’une fois", async () => {
    const { parent, kid } = await kidWithWallet();
    const home = await h.call("/kid", { token: kid });
    const cheap = home.json.rewards.find((r: any) => r.costPoints <= 50);
    await h.call(`/kid/buy/${cheap.id}`, { token: kid, body: {} });
    const { json: pending } = await h.call("/redemptions?status=pending", { token: parent });
    const id = pending.redemptions[0].id;
    await Promise.all([
      h.call(`/redemptions/${id}/cancel`, { token: parent, body: {} }),
      h.call(`/redemptions/${id}/cancel`, { token: parent, body: {} }),
    ]);
    expect((await h.call("/kid", { token: kid })).json.child.wallet).toBe(50);
  });

  it("enregistre une image dans R2 et la resert", async () => {
    const { parent } = await kidWithWallet();
    const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    const res = await app.fetch(
      new Request("http://local/api/files", { method: "POST", headers: { Authorization: `Bearer ${parent}`, "Content-Type": "image/png" }, body: png }),
      h.env,
    );
    expect(res.status).toBe(201);
    const { url } = (await res.json()) as { url: string };
    const back = await app.fetch(new Request(`http://local${url}`), h.env);
    expect(back.status).toBe(200);
    expect(back.headers.get("Content-Type")).toBe("image/png");
    expect(new Uint8Array(await back.arrayBuffer())).toEqual(png);
  });
});
