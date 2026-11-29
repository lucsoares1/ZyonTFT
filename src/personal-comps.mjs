export const isPersonalComp = comp => comp?.style === "Personalizada";
const stablePlan = value => JSON.stringify(value, (_key, item) => item && typeof item === "object" && !Array.isArray(item)
  ? Object.fromEntries(Object.keys(item).sort().map(key => [key, item[key]]))
  : item);

export function visiblePersonalComps({ rows, pending, drafts }) {
  const visible = new Map(rows.map(({ id, plan }) => [id, plan]));
  for (const { id, plan } of [...pending, ...drafts]) visible.set(id, plan);
  return [...visible.values()].filter(Boolean);
}

export function changePersonalComps(state, comps) {
  const previous = new Map(visiblePersonalComps(state).map(comp => [comp.id, comp]));
  const desired = new Map(comps.map(comp => [comp.id, comp]));
  const drafts = new Map(state.drafts.map(change => [change.id, change]));
  for (const id of new Set([...previous.keys(), ...desired.keys()])) {
    const plan = desired.get(id) || null;
    if (stablePlan(plan) !== stablePlan(previous.get(id) || null)) drafts.set(id, { id, plan });
  }
  return { ...state, drafts: [...drafts.values()] };
}

export function queuePersonalComps(state, newRevision) {
  const occupied = new Set(state.pending.map(change => change.id));
  const revisions = new Map(state.rows.map(row => [row.id, row.revision]));
  const pending = [...state.pending];
  const drafts = state.drafts.filter(change => {
    if (occupied.has(change.id) || pending.length >= 50) return true;
    pending.push({ ...change, revision: newRevision(), expected: revisions.get(change.id) || null });
    return false;
  });
  return { ...state, pending, drafts };
}

export function receivePersonalComps(state, rows) {
  const revisions = new Map(rows.map(row => [row.id, row.revision]));
  const conflicts = new Set(state.pending.filter(change => revisions.get(change.id) !== change.revision).map(change => change.id));
  return {
    state: { rows, pending: [], drafts: state.drafts.filter(change => !conflicts.has(change.id)) },
    conflicts: conflicts.size,
  };
}

export function bindPersonalComps(saved, owner, plans, originals = []) {
  const ordered = list => [...list].sort((left, right) => left.id.localeCompare(right.id));
  if (saved.personalCompOwner === owner && stablePlan(ordered(saved.comps.filter(isPersonalComp))) === stablePlan(ordered(plans))) return saved;
  const personalIds = new Set(plans.map(plan => plan.id));
  const removed = new Set(saved.comps.filter(comp => isPersonalComp(comp) && !personalIds.has(comp.id)).map(comp => comp.id));
  const publicPlans = saved.comps.filter(comp => !isPersonalComp(comp) && !personalIds.has(comp.id));
  const publicIds = new Set(publicPlans.map(plan => plan.id));
  const comps = [...plans, ...publicPlans, ...originals.filter(comp => removed.has(comp.id) && !publicIds.has(comp.id) && !isPersonalComp(comp))];
  const pinned = !removed.has(saved.pinned) && comps.some(comp => comp.id === saved.pinned) ? saved.pinned : null;
  const active = comps.some(comp => comp.id === saved.active) ? saved.active : comps[0]?.id;
  const selected = pinned === saved.pinned ? saved.selected : [];
  const withoutRemoved = entries => Object.fromEntries(Object.entries(entries || {}).filter(([id]) => !removed.has(id)));
  return {
    ...saved, personalCompOwner: owner, comps, active, pinned, selected,
    overlayPlans: withoutRemoved(saved.overlayPlans),
    checklists: withoutRemoved(saved.checklists),
    levelContexts: withoutRemoved(saved.levelContexts),
  };
}
