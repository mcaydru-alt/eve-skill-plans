// SP weights use the same rank thresholds as the catalog; no clock extrapolation.
export const threshold = (rank, level) => level ? Math.ceil(rank * 250 * 2 ** (2.5 * (level - 1))) : 0;
export function calculateProgress(lines, ranks, ids, snapshot) {
  const skills = new Map(snapshot.skills.map(s => [s.skill_id, s]));
  const queued = new Set(snapshot.queue.filter(q => !q.finish_date || Date.parse(q.finish_date) > snapshot.fetchedAt)
    .map(q => q.skill_id + ':' + q.finished_level));
  let total = 0, trained = 0, inQueue = 0, completeLevels = 0, queuedLevels = 0;
  const remaining = [], unavailable = new Set(), seen = new Set();
  for (const line of lines) {
    if (seen.has(line)) continue;
    seen.add(line);
    const name = line.slice(0, -2), level = Number(line.at(-1)), rank = ranks[name]?.[0], id = ids[name];
    if (!Number.isInteger(rank) || rank < 1 || !Number.isSafeInteger(id) || !Number.isInteger(level) || level < 1 || level > 5) {
      unavailable.add(name); continue;
    }
    const low = threshold(rank, level - 1), high = threshold(rank, level), cost = high - low;
    const skill = skills.get(id), trainedLevel = skill?.trained_skill_level || 0;
    // Trained levels are permanent progress. Active levels can include temporary or restricted access.
    const points = Math.max(skill?.skillpoints_in_skill || 0, threshold(rank, trainedLevel));
    const earned = Math.max(0, Math.min(cost, points - low));
    total += cost; trained += earned;
    if (trainedLevel >= level) { completeLevels++; continue; }
    remaining.push(line);
    if (queued.has(id + ':' + level)) { inQueue += cost - earned; queuedLevels++; }
  }
  return { total, trained, inQueue, notQueued: Math.max(0, total - trained - inQueue),
    remainingSP: total - trained, completeLevels, queuedLevels, levels: seen.size, remaining, unavailable: [...unavailable] };
}
