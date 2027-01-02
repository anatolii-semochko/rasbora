import React, { useState } from 'react'
import { CCol, CFormInput, CFormLabel, CRow, CTable } from '@coreui/react'
import { t } from 'src/i18n'

// The Resource Monitor's "Configuration" tab: the two thresholds of each reading and how long a level
// waits and holds (resourceMonitor.ts). Staged; written when the modal's Save runs ('*').

const ROWS = [
  { label: () => `CPU, %`, warn: 'cpuWarnMax', error: 'cpuMax', max: 100 },
  { label: () => `${t('Memory')}, %`, warn: 'ramWarnMax', error: 'ramMax', max: 100 },
  { label: () => `${t('Disk')}, %`, warn: 'diskWarnMax', error: 'diskMax', max: 100 },
  { label: () => `${t('Temperature')}, °C`, warn: 'tempWarnMax', error: 'tempMax', max: 150 },
]
const TIMING = [
  {
    key: 'raiseSeconds',
    label: () => t('Raise after, s'),
    hint: () => t('A short spike (a build, a nightly job) raises nothing.'),
    fallback: 30,
    max: 600,
  },
  {
    key: 'hysteresis',
    label: () => t('Clear below the threshold by'),
    hint: () => t('In % or °C: a value hovering at the threshold is not reported again and again.'),
    fallback: 0,
    max: 20,
  },
  {
    key: 'holdSeconds',
    label: () => t('...and stay there, s'),
    hint: () => t('Only then the message is closed.'),
    fallback: 0,
    max: 600,
  },
]

const ResourceMonitorSettingsSection = ({ process, extraConfigRef }) => {
  const [form, setForm] = useState(() =>
    Object.fromEntries([
      ...ROWS.flatMap((r) => [r.warn, r.error]).map((k) => [k, String(process.config[k] ?? 0)]),
      ...TIMING.map((f) => [f.key, String(process.config[f.key] ?? f.fallback)]),
    ]),
  )
  const edit = (key, text, max) => {
    setForm({ ...form, [key]: text })
    const value = Number(text)
    // an unfinished entry is not staged - the saved value stays
    if (text.trim() === '' || !Number.isFinite(value)) {
      const staged = { ...(extraConfigRef.current ?? {}) }
      delete staged[key]
      extraConfigRef.current = staged
      return
    }
    extraConfigRef.current = {
      ...(extraConfigRef.current ?? {}),
      [key]: Math.min(max, Math.max(0, value)),
    }
  }
  const input = (key, max, label) => (
    <CFormInput
      type="number"
      min={0}
      max={max}
      aria-label={label}
      value={form[key]}
      onChange={(e) => edit(key, e.target.value, max)}
    />
  )
  return (
    <>
      <h6>{t('Thresholds')}</h6>
      <CTable small borderless align="middle" className="mb-1">
        <thead>
          <tr className="small text-body-secondary">
            <th />
            <th>{t('Warning above')}</th>
            <th>{t('Error above')}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((r) => {
            const [warn, error] = [Number(form[r.warn]), Number(form[r.error])]
            const wrong = warn > 0 && error > 0 && warn >= error
            return (
              <React.Fragment key={r.warn}>
                <tr>
                  <td>{r.label()}</td>
                  <td>{input(r.warn, r.max, `${r.label()} - ${t('Warning above')}`)}</td>
                  <td>{input(r.error, r.max, `${r.label()} - ${t('Error above')}`)}</td>
                </tr>
                {wrong && (
                  <tr>
                    <td />
                    <td colSpan={2} className="small text-warning-emphasis pt-0">
                      {t('The warning should be below the error, or it will never be seen.')}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            )
          })}
        </tbody>
      </CTable>
      <p className="small text-body-secondary">{t('0 - this threshold is not checked.')}</p>
      <h6>{t('When to report')}</h6>
      <CRow className="g-3">
        {TIMING.map((f) => (
          <CCol sm={4} key={f.key}>
            <CFormLabel className="small mb-1">{f.label()}</CFormLabel>
            {input(f.key, f.max, f.label())}
            <div className="small text-body-secondary mt-1">{f.hint()}</div>
          </CCol>
        ))}
      </CRow>
    </>
  )
}

ResourceMonitorSettingsSection.settingsTabs = [t('Configuration')]

export default ResourceMonitorSettingsSection
