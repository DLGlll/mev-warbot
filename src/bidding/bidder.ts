export function ladderTipsGwei(max: number): number[] {
  const steps = [0.5, 1, 2, 5, 10, max];
  return steps.filter(x => x <= max);
}
