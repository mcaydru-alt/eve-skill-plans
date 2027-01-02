import catalog from './catalog-skills.json';
import { calculateProgress } from './plan-progress.mjs';
import { queueStatus } from './eve-data.mjs';
export function installPlannerTracking(planner) {
  const $ = id => document.getElementById(id), text = (id, value) => { $(id).textContent = value; };
  const n = value => value.toLocaleString('en-US');
  let session = null;
  function empty(message, state) {
    text('planProgressHelp', message); text('planProgressState', state);
    text('progressMetrics', ''); text('progressTraining', ''); text('progressFetched', '');
    $('progressActions').hidden = true; $('remainingQueue').textContent = ''; $('remainingBatches').replaceChildren();
    for (const id of ['progressTrained', 'progressQueued']) $(id).style.width = '0%';
    $('planProgressTrack').removeAttribute('role'); $('planProgressTrack').removeAttribute('aria-valuenow');
    $('planProgressTrack').setAttribute('aria-hidden', 'true'); $('planProgressTrack').removeAttribute('aria-valuetext');
  }
  function render() {
    const state = planner.state(), owner = state.characters.find(c => c.id === state.plan.characterId);
    const characters = [...state.characters];
    if (session && !characters.some(c => c.id === session.character.id)) characters.push(session.character);
    $('planCharacter').replaceChildren(new Option('Unassigned · plan without a character', ''),
      ...characters.map(c => new Option(c.name + (session?.character.id === c.id ? ' · connected' : ''), c.id)));
    $('planCharacter').value = owner ? String(owner.id) : '';
    $('forgetCharacter').disabled = !owner;
    text('characterConnectionSummary', session ? 'Connected as ' + session.character.name + '. Choose a character for each plan above.' :
      'Sign in to read a character’s skills and queue. Existing and imported plans start unassigned.');
    if (!owner) return empty('Assign a connected character to this plan to see its training progress. The full plan queue stays available.', 'Unassigned');
    if (!session || session.character.id !== owner.id) return empty('Connect ' + owner.name + ' to view this plan’s progress. Character assignment is saved; skills are read again after each sign-in.', 'Awaiting ' + owner.name);
    if (!state.lines.length) return empty('This plan has no goals yet. Add courses to see progress for ' + owner.name + '.', 'No goals');
    const result = calculateProgress(state.lines, state.ranks, catalog.skills, session.snapshot);
    if (result.unavailable.length) return empty('Progress is unavailable because some skills could not be mapped: ' + result.unavailable.join(', '), 'Mapping unavailable');
    const fraction = result.total ? result.trained / result.total : 0;
    const percent = result.trained === result.total ? 100 : Math.min(99.9, Math.round(fraction * 1000) / 10);
    text('planProgressState', percent + '% trained');
    text('planProgressHelp', 'Progress for ' + owner.name + ' is weighted by required SP, including partial levels. Blue shows untrained SP already in the EVE queue.');
    text('progressMetrics', `${n(result.trained)} / ${n(result.total)} SP trained · ${result.completeLevels} / ${result.levels} levels completed · ${n(result.inQueue)} SP in queue · ${n(result.notQueued)} SP not queued`);
    const training = session.snapshot.queue.find(q => queueStatus(q, session.snapshot.fetchedAt) === 'Training now (snapshot)');
    const name = training && Object.keys(catalog.skills).find(k => catalog.skills[k] === training.skill_id);
    text('progressTraining', training ? 'Training at snapshot: ' + (name || 'Skill type ' + training.skill_id) + ' ' + training.finished_level +
      (state.lines.includes(name + ' ' + training.finished_level) ? ' · required by this plan' : ' · outside this plan') : 'No actively training entry identified in this snapshot.');
    text('progressFetched', 'Snapshot fetched ' + new Date(session.snapshot.fetchedAt).toLocaleString() + '. EVE may return cached data. Use Refresh snapshot for a new read; no progress is projected from the clock.');
    $('progressTrained').style.width = fraction * 100 + '%';
    $('progressQueued').style.width = result.inQueue / result.total * 100 + '%';
    const track = $('planProgressTrack'); track.removeAttribute('aria-hidden'); track.setAttribute('role', 'progressbar');
    track.setAttribute('aria-valuemin', '0'); track.setAttribute('aria-valuemax', '100'); track.setAttribute('aria-valuenow', percent);
    track.setAttribute('aria-valuetext', `${percent}% trained; ${n(result.inQueue)} SP queued; ${n(result.notQueued)} SP not queued`);
    $('progressActions').hidden = false;
    text('remainingSummary', result.remaining.length ? `${result.remaining.length} levels still to train · ${n(result.remainingSP)} remaining SP` : 'All required levels are trained.');
    $('copyRemaining').disabled = !result.remaining.length;
    $('copyRemaining').onclick = () => planner.copy(result.remaining, 'Remaining queue');
    text('remainingQueue', result.remaining.join('\n'));
    $('remainingBatches').replaceChildren();
    if (result.remaining.length > 150) for (let i = 0; i < result.remaining.length; i += 150) {
      const btn = document.createElement('button'); btn.textContent = 'Copy ' + (i + 1) + '–' + Math.min(i + 150, result.remaining.length);
      btn.onclick = () => planner.copy(result.remaining.slice(i, i + 150), 'Remaining batch ' + (i / 150 + 1)); $('remainingBatches').append(btn);
    }
  }
  $('planCharacter').addEventListener('change', () => {
    const id = Number($('planCharacter').value);
    const character = session?.character.id === id ? session.character : planner.state().characters.find(c => c.id === id);
    planner.assign(character || null);
  });
  $('forgetCharacter').addEventListener('click', () => {
    const state = planner.state(), id = state.plan.characterId, owner = state.characters.find(c => c.id === id);
    if (!owner) return;
    const count = state.plans.filter(p => p.characterId === id).length;
    if (confirm('Forget ' + owner.name + ' and unassign ' + count + ' plan(s)? All plan goals will be kept.')) {
      if (session?.character.id === id) $('disconnect').click();
      planner.forget(id);
    }
  });
  window.addEventListener('catalog-planner-changed', render);
  render();
  return {
    snapshot(character, snapshot) {
      session = { character: { id: character.id, name: character.name }, snapshot };
      planner.updateName(character); render();
    },
    clear() { session = null; render(); }
  };
}
