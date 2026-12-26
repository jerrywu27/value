// Shared by the Worker and the browser so manual selections use the same rule.
// All values are integers in the currency's minor unit. No cross-currency math.
export function researchSummary(items) {
  const sorted = items.map(x => x.medianMinor).sort((a,b)=>a-b);
  if (sorted.some(x => !Number.isSafeInteger(x) || x < 1)) throw new TypeError("invalid sample");
  if (sorted.length < 3) return null;
  // Type-7 linear quantiles. Round once to the nearest minor unit.
  function valueAt(p) {
    const rank=(sorted.length-1)*p, left=Math.floor(rank), right=Math.ceil(rank);
    return Math.round(sorted[left]+(sorted[right]-sorted[left])*(rank-left));
  }
  return { posts: sorted.length, lowerMinor:valueAt(.25), medianMinor:valueAt(.5), upperMinor:valueAt(.75) };
}
