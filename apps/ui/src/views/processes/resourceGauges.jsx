import React, { useEffect, useState } from 'react'
import { api } from '../../api/client'
import { useProcessesLiveState } from '../../api/useLiveProcess'
import { t } from 'src/i18n'

// What the Resource Monitor shows (its panel and its Dashboard avatar): the computer's own readings and,
// where a control node watches this computer (the `control-node` process), the node's - the enclosure's
// climate, the 5 V supply, the fan. The node's thresholds and messages stay that process's own; here they
// are only drawn.

const ICONS = {
  // a processor
  cpu: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="0.8" />
      <path d="M9 3v3M12 3v3M15 3v3M9 18v3M12 18v3M15 18v3M3 9h3M3 12h3M3 15h3M18 9h3M18 12h3M18 15h3" />
    </>
  ),
  // a memory module
  ram: (
    <>
      <path d="M2.5 7h19v9h-8l-1.5-1.5L10.5 16h-8z" />
      <path d="M6 10v3M10 10v3M14 10v3M18 10v3M5 16v2M8 16v2M16 16v2M19 16v2" />
    </>
  ),
  // disk platters
  disk: (
    <>
      <ellipse cx="12" cy="6" rx="8" ry="3" />
      <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
    </>
  ),
  temp: (
    <>
      <path d="M14 13.500V5a2.5 2.5 0 0 0-5 0v8.500a4.5 4.5 0 1 0 5 0z" />
      <path d="M11.5 9v8M17.5 6h3M17.5 10h2" />
      <circle cx="11.5" cy="17.2" r="1.3" />
    </>
  ),
  // a cabinet
  enclosure: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="2" />
      <path d="M8 7h8M8 10h8M16 15v2" />
    </>
  ),
  humidity: (
    <path d="M12 3c3.5 4.3 6 7.5 6 11a6 6 0 0 1-12 0c0-3.5 2.5-6.7 6-11zM9.5 15a2.8 2.8 0 0 0 2.5 2.5" />
  ),
  // a plug
  supply: <path d="M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4" />,
  fan: (
    <>
      <circle cx="12" cy="12" r="1.8" />
      <path d="M12 10.200c-2-4 0-7 2.5-7s3 4-.9 7.400M13.8 12c4-2 7 0 7 2.500s-4 3-7.4-.900M12 13.800c2 4 0 7-2.5 7s-3-4 .9-7.400M10.2 12c-4 2-7 0-7-2.500s4-3 7.4.9" />
    </>
  ),
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
// 0 and an unset threshold - not checked (resourceMonitor.ts)
const on = (v) => (v ? v : undefined)
const TEMP_SCALE = 110

/** The computer's gauges from the process's metrics and thresholds. */
export const computerGauges = (processId, m, c) => {
  const gb = (v) => num(v)?.toFixed(num(v) >= 100 ? 0 : 1)
  return [
    {
      key: 'cpu',
      label: 'CPU',
      icon: ICONS.cpu,
      value: num(m.cpu),
      unit: '%',
      limits: { min: 0, max: 100, warnHigh: on(c.cpuWarnMax), errHigh: on(c.cpuMax) },
      note: num(m.cores) && t('{{n}} cores', { n: m.cores }),
    },
    {
      key: 'ram',
      label: t('Memory'),
      icon: ICONS.ram,
      value: num(m.ram),
      unit: '%',
      limits: { min: 0, max: 100, warnHigh: on(c.ramWarnMax), errHigh: on(c.ramMax) },
      note:
        num(m.ramTotalGb) &&
        t('{{used}} of {{total}} GB', { used: gb(m.ramUsedGb), total: gb(m.ramTotalGb) }),
    },
    {
      key: 'disk',
      label: t('Disk'),
      icon: ICONS.disk,
      value: num(m.disk),
      unit: '%',
      limits: { min: 0, max: 100, warnHigh: on(c.diskWarnMax), errHigh: on(c.diskMax) },
      note: num(m.diskFreeGb) !== undefined && t('{{free}} GB free', { free: gb(m.diskFreeGb) }),
    },
    {
      key: 'temp',
      label: t('Temperature'),
      icon: ICONS.temp,
      value: num(m.temp),
      unit: '°C',
      limits: { min: 0, max: TEMP_SCALE, warnHigh: on(c.tempWarnMax), errHigh: on(c.tempMax) },
      note: t('the hottest sensor'),
    },
  ]
    .filter((g) => g.key !== 'temp' || g.value !== undefined)
    .map((g) => ({ ...g, series: `process:${processId}:${g.key}` }))
}

/** The control node's gauges; only what it measures. */
export const nodeGauges = (processId, m, c) => {
  const range = (min, warnMin, warnMax, max) => ({
    errLow: min ?? undefined,
    warnLow: warnMin ?? undefined,
    warnHigh: warnMax ?? undefined,
    errHigh: max ?? undefined,
  })
  const current = num(m.current)
  const power = num(m.power)
  return [
    {
      key: 'temperature',
      label: t('In the cabinet'),
      icon: ICONS.enclosure,
      value: num(m.temperature),
      unit: '°C',
      decimals: 1,
      limits: {
        min: 0,
        max: 60,
        ...range(c.envTempMin, c.envTempWarnMin, c.envTempWarnMax, c.envTempMax),
      },
    },
    {
      key: 'humidity',
      label: t('Humidity'),
      icon: ICONS.humidity,
      value: num(m.humidity),
      unit: '%',
      limits: {
        min: 0,
        max: 100,
        ...range(c.envHumidityMin, c.envHumidityWarnMin, c.envHumidityWarnMax, c.envHumidityMax),
      },
    },
    {
      key: 'voltage',
      label: t('Supply'),
      icon: ICONS.supply,
      value: num(m.voltage),
      unit: 'V',
      decimals: 2,
      limits: {
        min: 4,
        max: 6,
        ...range(c.supplyVoltMin, c.supplyVoltWarnMin, c.supplyVoltWarnMax, c.supplyVoltMax),
      },
      note:
        current !== undefined &&
        `${current.toFixed(2)} A${power !== undefined ? ` - ${power.toFixed(1)} W` : ''}`,
    },
    {
      key: 'fanDuty',
      label: t('Fan'),
      icon: ICONS.fan,
      value: num(m.fanDuty),
      unit: '%',
      limits: { min: 0, max: 100 },
      note: m.fanFailsafe === 1 && t('the node runs it by itself'),
    },
  ]
    .filter((g) => g.value !== undefined)
    .map((g) => ({ ...g, series: `process:${processId}:${g.key}` }))
}

/** Both groups, live: [{ key, title, gauges }] - the node's only where there is one. */
export const useResourceGroups = (process) => {
  const live = useProcessesLiveState()
  const [node, setNode] = useState(null)
  useEffect(() => {
    let cancelled = false
    api
      .listProcesses()
      .then((all) => !cancelled && setNode(all.find((p) => p.kind === 'control-node') ?? null))
      .catch(() => {}) // not allowed to see it - the computer's own readings only
    return () => {
      cancelled = true
    }
  }, [])
  const metricsOf = (p) => live[p.id]?.metrics ?? p.metrics ?? {}
  const groups = [
    {
      key: 'computer',
      title: t('Computer'),
      gauges: computerGauges(process.id, metricsOf(process), process.config ?? {}),
    },
  ]
  const fromNode = node ? nodeGauges(node.id, metricsOf(node), node.config ?? {}) : []
  if (fromNode.length) groups.push({ key: 'node', title: node.name, gauges: fromNode })
  return groups
}
