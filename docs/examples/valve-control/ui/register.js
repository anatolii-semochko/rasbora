import { processTypeRegistry } from 'src/processTypeRegistry'
import { dashboardRegistry } from 'src/dashboardRegistry'
import ValvePanel from './ValvePanel'
import ValveAvatar from './ValveAvatar'

processTypeRegistry.registerPanel('valve-control', ValvePanel)

dashboardRegistry.registerComponent({
  key: 'valve.panel',
  title: 'Valve control',
  processKind: 'valve-control',
  Component: ValvePanel,
  avatars: [{ key: 'now', title: 'Temperature now', Component: ValveAvatar }],
})
