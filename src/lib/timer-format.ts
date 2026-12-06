// Pure math/formatting for cooking timers — kept separate from timers.ts
// (which does the actual expo-notifications I/O) so this part is testable
// without mocking a native module.

export function remainingMillis(
  startedAt: number,
  durationSeconds: number,
  now: number,
): number {
  const elapsed = now - startedAt;
  return Math.max(0, durationSeconds * 1000 - elapsed);
}

export function isTimerDone(
  startedAt: number,
  durationSeconds: number,
  now: number,
): boolean {
  return remainingMillis(startedAt, durationSeconds, now) === 0;
}

/** "4:32", or "1:04:32" once it's running an hour or more. */
export function formatRemainingTime(remainingMs: number): string {
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const paddedSeconds = String(seconds).padStart(2, "0");

  if (hours > 0) {
    const paddedMinutes = String(minutes).padStart(2, "0");
    return `${hours}:${paddedMinutes}:${paddedSeconds}`;
  }

  return `${minutes}:${paddedSeconds}`;
}
