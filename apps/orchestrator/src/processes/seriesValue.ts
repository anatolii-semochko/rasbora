// A process's value for its time series (seriesLogger.ts).
// `metrics.values` - the loggable values; a process with plain metrics only (resource-monitor, control-node)
// keeps them on the top level
export const pathValue = (metrics: unknown, key: string): unknown => {
  const m = metrics as ({ values?: Record<string, unknown> } & Record<string, unknown>) | null | undefined;
  return m?.values?.[key] ?? m?.[key];
};
