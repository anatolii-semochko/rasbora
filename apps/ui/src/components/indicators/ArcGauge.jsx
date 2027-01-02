import React from 'react'
import { GAUGE_MUTED_COLORS, GAUGE_ZONE_COLORS, zoneAt } from './PrecisionRoundGauge'

// Arc gauge (2027-01-02, the Resource Monitor) - an open 240 degree arc for a flat panel, in the theme's
// own colours (the round gauges' white dials are for pictures): inside - the value's thick arc in its
// zone's colour, outside - the thin ring of the zones cut at the thresholds, each threshold named at its
// place. In the middle an icon of what is measured, the value and its unit. An <svg> of its own, as wide
// as its box.
//
// limits: { min, max, errLow, warnLow, warnHigh, errHigh } - a missing threshold is not drawn
// icon:   SVG children in a 24 x 24 box, drawn with currentColor strokes

const START = 150 // degrees, screen coordinates (y down): lower left
const SWEEP = 240
const R_VALUE = 61
const VALUE_W = 19 // the value - the first thing the eye finds
const R_ZONES = 77
const R_NAMES = 88
const GAP = 1.2 // degrees between two zones

const polar = (deg, radius) => {
  const rad = (deg * Math.PI) / 180
  return [radius * Math.cos(rad), radius * Math.sin(rad)]
}

const arc = (from, to, radius) => {
  const [x0, y0] = polar(from, radius)
  const [x1, y1] = polar(to, radius)
  return `M${x0.toFixed(2)} ${y0.toFixed(2)} A${radius} ${radius} 0 ${to - from > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`
}

const ArcGauge = ({ value, limits, unit, decimals = 0, icon, label, title }) => {
  const { min, max } = limits
  const has = typeof value === 'number' && Number.isFinite(value)
  const at = (v) => START + ((Math.min(max, Math.max(min, v)) - min) / (max - min)) * SWEEP
  const zone = has ? zoneAt(value, limits) : null
  const color = zone ? GAUGE_ZONE_COLORS[zone] : GAUGE_MUTED_COLORS.absent
  const thresholds = [
    [limits.errLow, 'red'],
    [limits.warnLow, 'yellow'],
    [limits.warnHigh, 'yellow'],
    [limits.errHigh, 'red'],
  ].filter(([v]) => v != null && v > min && v < max)
  const cuts = [min, ...thresholds.map(([v]) => v), max].sort((a, b) => a - b)
  return (
    <svg
      viewBox="-106 -100 212 158"
      role="img"
      aria-label={`${label}: ${has ? `${value.toFixed(decimals)} ${unit}` : '-'}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {title && <title>{title}</title>}
      <path
        d={arc(START, START + SWEEP, R_VALUE)}
        fill="none"
        stroke="var(--cui-body-color)"
        strokeOpacity="0.08"
        strokeWidth={VALUE_W}
        strokeLinecap="round"
      />
      {has && at(value) > START + 0.5 && (
        <path
          d={arc(START, at(value), R_VALUE)}
          fill="none"
          stroke={color}
          strokeWidth={VALUE_W}
          strokeLinecap="round"
        />
      )}
      {cuts.slice(1).map((to, i) => {
        const from = cuts[i]
        if (to <= from) return null
        return (
          <path
            key={to}
            d={arc(at(from) + (i ? GAP : 0), at(to) - (i < cuts.length - 2 ? GAP : 0), R_ZONES)}
            fill="none"
            stroke={GAUGE_ZONE_COLORS[zoneAt((from + to) / 2, limits)]}
            strokeWidth="4"
          />
        )
      })}
      {thresholds.map(([v, c]) => {
        const [x, y] = polar(at(v), R_NAMES)
        return (
          <text
            key={`${c}${v}`}
            x={x}
            y={y + 3.5}
            fontSize="10.5"
            fontWeight="600"
            textAnchor={Math.abs(x) < 12 ? 'middle' : x > 0 ? 'start' : 'end'}
            fill={`color-mix(in srgb, ${GAUGE_ZONE_COLORS[c]} 72%, var(--cui-body-color))`}
          >
            {v}
          </text>
        )
      })}
      <g
        transform="translate(-13 -41) scale(1.08)"
        fill="none"
        stroke="var(--cui-secondary-color)"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {icon}
      </g>
      <text
        y="17"
        textAnchor="middle"
        fontSize="31"
        fontWeight="700"
        fill={zone === 'red' ? 'var(--cui-danger)' : 'var(--cui-body-color)'}
        style={{ fontVariantNumeric: 'tabular-nums lining-nums' }}
      >
        {has ? value.toFixed(decimals) : '-'}
      </text>
      <text
        y="33"
        textAnchor="middle"
        fontSize="13"
        fontStyle="italic"
        fill="var(--cui-secondary-color)"
      >
        {unit}
      </text>
    </svg>
  )
}

export default ArcGauge
