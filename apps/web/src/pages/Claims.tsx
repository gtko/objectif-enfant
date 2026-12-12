import { useState } from "react";
import { api } from "../data/api";
import type { Child, Claim } from "../data/types";
import { artValue } from "../ui/art";
import { claimsWords } from "../ui/auto";
import { Art, celebrate, chime } from "../ui/components";
import type { ParentCtx } from "./ParentApp";

/** Missions cochées par cet enfant qui attendent un parent. */
export const claimsOf = (claims: readonly Claim[], childId: string): Claim[] => claims.filter((c) => c.childId === childId);

/** Message après une validation : les points rendus, ou le rappel que le plafond est déjà atteint. */
export function approvedText(titles: readonly string[], delta: number, name: string): string {
  const what = titles.length === 1 ? `Mission validée : ${titles[0]}` : `${titles.length} missions validées`;
  return delta > 0 ? `${what} · +${delta} pour ${name}` : `${what} · ${name} a déjà tous ses points, bravo !`;
}

/**
 * Le rituel du soir : ce que l'enfant a coché sur sa tablette, à valider avec lui (ou à refuser).
 * Quand la famille compte les missions toutes seules au bilan, la carte sert surtout à refuser ce qui n'a pas été fait.
 */
export function ClaimsCard({ ctx, child, onDone }: { ctx: ParentCtx; child: Child; onDone?: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const mine = claimsOf(ctx.data.claims, child.id);
  if (mine.length === 0) return null;
  const words = claimsWords(child.name, ctx.data.family.autoClaims);
  const refresh = () => Promise.all([ctx.reload(), onDone?.()]);
  const run = async (work: () => Promise<string>, party: boolean) => {
    setBusy(true);
    try {
      const text = await work();
      await refresh();
      if (party) {
        celebrate();
        chime();
      }
      ctx.toast(text);
    } catch (e) {
      ctx.fail(e);
      await refresh().catch(() => undefined);
    } finally {
      setBusy(false);
    }
  };
  const approve = (list: Claim[]) => run(async () => {
    let delta = 0;
    for (const claim of list) delta += (await api.approveClaim(claim.id)).delta;
    return approvedText(list.map((c) => c.title), delta, child.name);
  }, true);
  const refuse = (claim: Claim) => run(async () => {
    await api.refuseClaim(claim.id);
    return `Pas cette fois : ${claim.title}`;
  }, false);
  return (
    <section className="card stack p-claims" aria-label={words.title}>
      <h2 className="p-section-title"><Art value={artValue("mascot-wave")} size={36} />{words.title}</h2>
      <p className="muted small" style={{ margin: 0 }}>{words.intro}</p>
      {mine.some((c) => c.late) && <p className="pill gold p-late" role="note">Le bilan est déjà passé : les points validés maintenant vont droit dans la cagnotte.</p>}
      <ul className="p-claim-list">
        {mine.map((c) => (
          <li key={c.id} className="p-claim">
            <Art value={c.emoji} size={40} />
            <span className="p-claim-title">{c.title}</span>
            <span className="pts">+{c.points}</span>
            <span className="p-claim-actions">
              <button className="btn ghost small" disabled={busy} aria-label={`Pas cette fois : ${c.title}`} onClick={() => void refuse(c)}>Pas cette fois</button>
              <button className="btn mint small" disabled={busy} aria-label={`Valider : ${c.title}`} onClick={() => void approve([c])}>Valider</button>
            </span>
          </li>
        ))}
      </ul>
      {mine.length > 1 && <button className="btn gold" disabled={busy} onClick={() => void approve(mine)}>Tout valider ({mine.length})</button>}
    </section>
  );
}
