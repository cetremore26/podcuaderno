/** Screen readers only hear the start, 25, 50 and 75 % and the end (B36). */
const MILESTONES = [25, 50, 75];

/** The milestone just reached when going from `previous` to `percent`, or null. */
export function milestoneReached(previous: number, percent: number): number | null {
  const reached = MILESTONES.filter((milestone) => previous < milestone && percent >= milestone);
  return reached.at(-1) ?? null;
}
