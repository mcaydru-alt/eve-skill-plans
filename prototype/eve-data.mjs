export const SCOPES = Object.freeze(['esi-skills.read_skills.v1', 'esi-skills.read_skillqueue.v1']);
export const COMPATIBILITY_DATE = '2026-12-31';
export const PENDING_KEY = 'eve.esi.prototype.oauth.v1';
export const CONFIG_KEY = 'eve.esi.prototype.client.v1';
export const PENDING_TTL = 10 * 60 * 1000;
const integer = (v, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v) && v >= min && v <= max;
const level = v => integer(v, 0, 5);
const date = v => v === undefined || (typeof v === 'string' && v.length < 50 && Number.isFinite(Date.parse(v)));
export function validateSnapshot(skills, queue) {
  if (!skills || !integer(skills.total_sp) || (skills.unallocated_sp !== undefined && !integer(skills.unallocated_sp)) ||
      !Array.isArray(skills.skills) || skills.skills.length > 10000 || !Array.isArray(queue) || queue.length > 1000) throw Error('Invalid ESI snapshot');
  const ids = new Set(), positions = new Set();
  for (const s of skills.skills) {
    if (!s || !integer(s.skill_id, 1) || ids.has(s.skill_id) || !level(s.trained_skill_level) ||
        !level(s.active_skill_level) || !integer(s.skillpoints_in_skill)) throw Error('Invalid ESI skill');
    ids.add(s.skill_id);
  }
  for (const q of queue) {
    if (!q || !integer(q.skill_id, 1) || !integer(q.queue_position, 0, 999) || positions.has(q.queue_position) ||
        !integer(q.finished_level, 1, 5) || !date(q.start_date) || !date(q.finish_date) ||
        ['level_start_sp', 'level_end_sp', 'training_start_sp'].some(k => q[k] !== undefined && !integer(q[k]))) throw Error('Invalid ESI queue');
    positions.add(q.queue_position);
  }
  return { skills: skills.skills, totalSP: skills.total_sp, unallocatedSP: skills.unallocated_sp,
    queue: [...queue].sort((a, b) => a.queue_position - b.queue_position) };
}
export function queueStatus(q, now) {
  const start = Date.parse(q.start_date), finish = Date.parse(q.finish_date);
  if (Number.isFinite(start) && Number.isFinite(finish) && finish > start) {
    if (start <= now && finish > now) return 'Training now (snapshot)';
    if (start > now) return 'Scheduled';
    return 'Finished in snapshot';
  }
  return 'Queued · timing unavailable';
}
export function validPending(p, redirectUri, now) {
  return p && typeof p.clientId === 'string' && /^[a-zA-Z0-9_-]{8,128}$/.test(p.clientId) &&
    p.redirectUri === redirectUri && typeof p.state === 'string' && /^[a-zA-Z0-9_-]{32,128}$/.test(p.state) &&
    typeof p.verifier === 'string' && /^[a-zA-Z0-9_-]{43,128}$/.test(p.verifier) &&
    integer(p.createdAt) && p.createdAt <= now && now - p.createdAt < PENDING_TTL;
}
