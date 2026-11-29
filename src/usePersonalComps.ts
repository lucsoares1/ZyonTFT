import { useLayoutEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { byId, initialComps, type Comp } from "./data";
import { bindPersonalComps, changePersonalComps, isPersonalComp, queuePersonalComps, receivePersonalComps, visiblePersonalComps } from "./personal-comps.mjs";

export type PersonalCompRow = { id: string; revision: string; plan: Comp | null };
export type PersonalCompChange = PersonalCompRow & { expected: string | null };
type Draft = Pick<PersonalCompRow, "id" | "plan">;
type Cache = { rows: PersonalCompRow[]; pending: PersonalCompChange[]; drafts: Draft[] };
type SyncStatus = "loading" | "pending" | "synced" | "offline" | "conflict";
type SavedPlans = { comps: Comp[]; active: string; pinned: string | null; selected: string[]; personalCompOwner?: string };

function restoreCache(key: string): Cache | null {
  try {
    const cache = JSON.parse(localStorage.getItem(key) || "null");
    if (Array.isArray(cache?.rows) && Array.isArray(cache?.pending) && Array.isArray(cache?.drafts)) return cache;
  } catch { /* The local preferences can still supply the plans. */ }
  return null;
}

function usablePlans(state: Cache): Comp[] {
  return visiblePersonalComps(state).filter((plan: Comp) => isPersonalComp(plan) && typeof plan.name === "string" && Array.isArray(plan.champions)).map((plan: Comp) => {
    const champions = plan.champions.filter(id => typeof id === "string" && Object.hasOwn(byId, id));
    return champions.length === plan.champions.length && Object.hasOwn(byId, plan.carry)
      ? plan : { ...plan, champions, carry: champions[0] || initialComps[0].carry };
  });
}

export function usePersonalComps<T extends SavedPlans>(owner: string | undefined, hydrated: boolean, saved: T, setSaved: Dispatch<SetStateAction<T>>, catalog: Comp[]) {
  const [status, setStatus] = useState<SyncStatus>("loading");
  type Session = { owner: string; key: string; cache: Cache; running: boolean; stopped: boolean };
  const session = useRef<Session | null>(null);
  const [bound, setBound] = useState<Session | null>(null);
  const originals = useRef(catalog);
  useLayoutEffect(() => { originals.current = catalog; }, [catalog]);
  const sync = window.zyon?.syncPersonalComps;
  const enabled = Boolean(sync);

  useLayoutEffect(() => {
    if (!owner || !sync || !hydrated) return;
    const key = `zyon:personal-comps:${owner}`;
    let cache = restoreCache(key);
    if (!cache) {
      const legacy = !saved.personalCompOwner || saved.personalCompOwner === owner ? saved.comps.filter(isPersonalComp) : [];
      cache = { rows: [], pending: [], drafts: legacy.map(plan => ({ id: plan.id, plan })) };
    }
    const account = { owner, key, cache, running: false, stopped: false };
    session.current = account;
    setBound(account);
    setStatus("loading");
    setSaved(previous => bindPersonalComps(previous, owner, usablePlans(account.cache), originals.current) as T);
    return () => { account.stopped = true; session.current = null; };
  }, [owner, hydrated, sync, setSaved]);

  useLayoutEffect(() => {
    const account = session.current;
    if (!account || bound !== account || !sync || saved.personalCompOwner !== account.owner) return;
    const previous = account.cache;
    const next = changePersonalComps(previous, saved.comps.filter(isPersonalComp)) as Cache;
    account.cache = next;
    try {
      localStorage.setItem(account.key, JSON.stringify(next));
    } catch {
      setStatus("offline");
      return;
    }
    if (next.pending.length || next.drafts.length) setStatus("pending");
    const run = async () => {
      if (account.running || account.stopped) return;
      account.running = true;
      try {
        do {
          account.cache = queuePersonalComps(account.cache, () => crypto.randomUUID()) as Cache;
          localStorage.setItem(account.key, JSON.stringify(account.cache));
          const received = await sync(account.owner, account.cache.pending);
          if (account.stopped) return;
          if (!received?.rows) {
            setStatus("offline");
            return;
          }
          const prior = usablePlans(account.cache);
          const result = receivePersonalComps(account.cache, received.rows);
          account.cache = result.state as Cache;
          localStorage.setItem(account.key, JSON.stringify(account.cache));
          const plans = usablePlans(account.cache);
          setSaved(current => {
            if (current.personalCompOwner !== account.owner) return current;
            // Preserve edits queued in React while this response was being applied.
            const edits = changePersonalComps({ rows: prior.map(plan => ({ id: plan.id, plan })), pending: [], drafts: [] }, current.comps.filter(isPersonalComp)).drafts;
            const nextPlans = new Map(plans.map(plan => [plan.id, plan]));
            for (const edit of edits) {
              if (edit.plan) nextPlans.set(edit.id, edit.plan);
              else nextPlans.delete(edit.id);
            }
            return bindPersonalComps(current, account.owner, [...nextPlans.values()], originals.current) as T;
          });
          setStatus(result.conflicts ? "conflict" : "synced");
        } while (account.cache.drafts.length && !account.stopped);
      } catch {
        if (!account.stopped) setStatus("offline");
      } finally { account.running = false; }
    };
    const debounce = window.setTimeout(run, 300);
    const refresh = window.setInterval(run, 15000);
    window.addEventListener("online", run);
    return () => {
      window.clearTimeout(debounce);
      window.clearInterval(refresh);
      window.removeEventListener("online", run);
    };
  }, [bound, saved.comps, saved.personalCompOwner, sync, setSaved]);

  return { enabled, ready: !enabled || Boolean(owner && hydrated && bound?.owner === owner && saved.personalCompOwner === owner), status };
}
