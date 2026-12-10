import { useCallback, useEffect, useState } from "react";
import { api, ApiError, tokenStore } from "./data/api";
import type { Me } from "./data/types";
import { Welcome } from "./pages/Welcome";
import { ParentApp } from "./pages/ParentApp";
import { KidApp } from "./pages/KidApp";

export function App() {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    if (!tokenStore.get()) {
      setMe(null);
      setLoading(false);
      return;
    }
    try {
      setMe(await api.me());
      setOffline(false);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) tokenStore.clear();
      else setOffline(true);
      setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const logout = async () => {
    await api.logout().catch(() => undefined);
    tokenStore.clear();
    setMe(null);
  };

  if (loading) return <div className="page hero"><img className="logo" src="/icon.svg" alt="Chargement" /></div>;
  if (offline) {
    return (
      <div className="page hero stack" style={{ alignItems: "center" }}>
        <div style={{ fontSize: 60 }}>📡</div>
        <h2>Pas de connexion</h2>
        <button className="btn" onClick={() => { setLoading(true); void load(); }}>Réessayer</button>
      </div>
    );
  }
  if (!me) return <Welcome onLogged={load} />;
  return me.kind === "parent" ? <ParentApp me={me} onLogout={logout} /> : <KidApp onLogout={logout} />;
}
