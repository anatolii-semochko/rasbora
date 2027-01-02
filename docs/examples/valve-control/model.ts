/** Whether the valve is open: below the band - open, above it - closed, inside - as it was. */
export function valveOpen(t: number, target: number, band: number, open: boolean): boolean {
  if (t < target - band) return true;
  if (t > target + band) return false;
  return open;
}
