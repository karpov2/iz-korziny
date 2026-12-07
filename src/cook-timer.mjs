export function readTimer(state, seconds, now) {
  const duration = seconds * 1000;
  const running = Number.isFinite(state?.deadline);
  const remaining = running ? state.deadline - now : state?.remaining ?? duration;
  const milliseconds = Math.min(duration, Math.max(0, remaining));
  const phase = milliseconds === 0 ? 'finished' : running ? 'running' : state ? 'paused' : 'idle';
  const rounded = Math.ceil(milliseconds / 1000);
  const time = `${Math.floor(rounded / 60)}:${String(rounded % 60).padStart(2, '0')}`;
  return { phase, time, milliseconds };
}

export function toggleTimer(state, seconds, now) {
  const { phase, milliseconds } = readTimer(state, seconds, now);
  if (phase === 'running') return { remaining: milliseconds };
  return { deadline: now + (phase === 'finished' ? seconds * 1000 : milliseconds) };
}
