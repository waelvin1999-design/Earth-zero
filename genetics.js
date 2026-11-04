export const TRAITS = ['curiosity','sociability','caution','cooperation','persistence'];
const clamp = n => Math.max(0, Math.min(100, n));
export const founderGenome = traits => Object.fromEntries(TRAITS.map(t => [t, [traits[t] ?? 50, traits[t] ?? 50]]));
export function inheritGenome(first, second, random = Math.random) {
  const a = first.genome || founderGenome(first.traits);
  const b = second.genome || founderGenome(second.traits);
  const mutations = [];
  const genome = Object.fromEntries(TRAITS.map(t => [t, [a, b].map(parent => {
    let allele = parent[t][random() < 0.5 ? 0 : 1];
    if (random() < 0.05) {
      allele = clamp(allele + Math.round(random() * 20 - 10));
      mutations.push(t);
    }
    return allele;
  })]));
  const traits = Object.fromEntries(TRAITS.map(t => [t, Math.round((genome[t][0] + genome[t][1]) / 2)]));
  return { genome, traits, mutations };
}

// Property inheritance is distinct from genetic inheritance. No memories or
// acquired knowledge are encoded in a child's genes.
export function inheritEstate(state, deceased, remember) {
  const heirs = state.agents.filter(a => a.alive && a.parents?.includes(deceased.id));
  if (!heirs.length) return;
  for (const field of ['inventory','wallet']) {
    for (const [item, value] of Object.entries(deceased[field] || {})) {
      let remaining = Math.max(0, Math.floor(value));
      for (let i = 0; i < heirs.length; i++) {
        const amount = Math.ceil(remaining / (heirs.length - i));
        if (!amount) continue;
        heirs[i][field] ||= {};
        heirs[i][field][item] = (heirs[i][field][item] || 0) + amount;
        remaining -= amount;
        remember(heirs[i], `I inherited ${amount} ${item} from ${deceased.name}.`);
      }
      deceased[field][item] = 0;
    }
  }
  for (const building of state.buildings || []) if (building.owner === deceased.id) building.owner = heirs[0].id;
  for (const vehicle of state.vehicles || []) if (vehicle.owner === deceased.id) vehicle.owner = heirs[0].id;
}
