import { useState } from "react";
import { api } from "../data/api";
import type { ParentAccount } from "../data/types";
import { SectionHead } from "../ui/components";
import { PasswordField } from "../ui/PasswordField";
import type { ParentCtx } from "./ParentApp";

export const MIN_PASSWORD = 8;
const MINIMUM = `${MIN_PASSWORD} caractères minimum`;

/** Réglages des comptes parents : qui a accès, ajouter l'autre parent, changer son propre mot de passe. */
export function ParentsSection({ ctx, meId }: { ctx: ParentCtx; meId: string | null }) {
  return (
    <>
      <section className="card stack c-section">
        <SectionHead icon="nav-kids" title="Les parents">
          <p className="muted small">Chaque parent a son propre accès. En cas d'oubli, l'un peut redonner un mot de passe à l'autre.</p>
        </SectionHead>
        <ul className="c-list">
          {ctx.data.parents.map((p) => <ParentRow key={p.id} ctx={ctx} parent={p} self={p.id === meId} />)}
        </ul>
      </section>
      <AddParent ctx={ctx} />
      <MyPassword ctx={ctx} />
    </>
  );
}

function ParentRow({ ctx, parent, self }: { ctx: ParentCtx; parent: ParentAccount; self: boolean }) {
  const [password, setPassword] = useState<string | null>(null);
  const reset = async () => {
    try {
      await api.resetParentPassword(parent.id, password ?? "");
      setPassword(null);
      ctx.toast(`Nouveau mot de passe enregistré pour ${parent.name}`);
    } catch (e) {
      ctx.fail(e);
    }
  };
  const remove = async () => {
    if (!window.confirm(`Retirer ${parent.name} ? Son accès est supprimé, les enfants et les points ne changent pas.`)) return;
    try {
      await api.removeParent(parent.id);
      await ctx.reload();
      ctx.toast(`${parent.name} n'a plus accès`);
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <li className="c-item c-parent">
      <div className="c-item-title">
        <span>{parent.name}</span>
        {self && <span className="pill gold">Toi</span>}
        <span className="muted small c-parent-email">{parent.email}</span>
      </div>
      {!self && password === null && (
        <div className="row wrap">
          <button className="btn ghost small" onClick={() => setPassword("")}>Réinitialiser le mot de passe</button>
          <button className="btn ghost small" onClick={() => void remove()}>Retirer</button>
        </div>
      )}
      {password !== null && (
        <div className="row wrap c-parent-reset">
          <input className="input" type="text" autoComplete="off" aria-label={`Nouveau mot de passe provisoire de ${parent.name}`}
            placeholder={MINIMUM} value={password} onChange={(e) => setPassword(e.target.value)} />
          <button className="btn small" disabled={password.length < MIN_PASSWORD} onClick={() => void reset()}>Valider</button>
          <button className="btn ghost small" onClick={() => setPassword(null)}>Annuler</button>
        </div>
      )}
    </li>
  );
}

function AddParent({ ctx }: { ctx: ParentCtx }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const add = async () => {
    try {
      await api.addParent(form);
      await ctx.reload();
      ctx.toast(`${form.name} peut maintenant se connecter`);
      setForm({ name: "", email: "", password: "" });
    } catch (e) {
      ctx.fail(e);
    }
  };
  return (
    <section className="card stack c-section">
      <SectionHead icon="nav-kids" title="Ajouter un parent">
        <p className="muted small">L'autre parent aura son propre accès, sur son téléphone ou sur le web.</p>
      </SectionHead>
      <input className="input" placeholder="Prénom" autoComplete="off" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
      <input className="input" type="email" placeholder="E-mail" autoComplete="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
      {/* En clair et hors du gestionnaire de mots de passe : c'est un mot de passe à transmettre, pas le sien. */}
      <input className="input" type="text" placeholder="Mot de passe provisoire" autoComplete="off" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <p className="muted small">{MINIMUM}. Note-le pour le lui donner : il ou elle pourra le changer ensuite dans Réglages.</p>
      <button className="btn ghost" disabled={!form.name || !form.email || form.password.length < MIN_PASSWORD} onClick={() => void add()}>Ajouter</button>
    </section>
  );
}

function MyPassword({ ctx }: { ctx: ParentCtx }) {
  const empty = { current: "", next: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const mismatch = form.confirm !== "" && form.confirm !== form.next;
  const ready = form.current !== "" && form.next.length >= MIN_PASSWORD && form.confirm === form.next;
  const change = async () => {
    try {
      await api.changePassword({ currentPassword: form.current, newPassword: form.next });
      setForm(empty);
      ctx.toast("Mot de passe changé");
    } catch (e) {
      ctx.fail(e);
    }
  };
  const set = (k: keyof typeof empty) => (value: string) => setForm((f) => ({ ...f, [k]: value }));
  return (
    <section className="card stack c-section">
      <SectionHead icon="nav-settings" title="Mon mot de passe">
        <p className="muted small">Tes autres appareils seront déconnectés, pas celui-ci.</p>
      </SectionHead>
      <PasswordField label="Mot de passe actuel" autoComplete="current-password" value={form.current} onChange={set("current")} />
      <PasswordField label="Nouveau mot de passe" hint={MINIMUM} autoComplete="new-password" minLength={MIN_PASSWORD}
        value={form.next} onChange={set("next")} />
      <PasswordField label="Confirmation" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
      {mismatch && <div className="pill red" role="alert">Les deux mots de passe ne sont pas identiques</div>}
      <button className="btn ghost" disabled={!ready} onClick={() => void change()}>Changer mon mot de passe</button>
    </section>
  );
}
