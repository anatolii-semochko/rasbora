# Central Wish (process kind)

This Rasbora as a segment under a central system (another Rasbora, a SCADA, a PLC): the centre says what it wants, the
segment decides how. Checked with a laptop as the centre and a Raspberry Pi 4 as the segment (2027-01-02).

## Setting it up

1. A **Set point** device here - the place the centre writes to.
2. A **Modbus TCP Server** (or OPC UA Server) process: the device as a writable tag, the values the centre should see as
   read-only ones; **Writes from outside** on; **Acts as** - a person with the right to control that device.
3. This process: the server's process, and per row - the device, the process that follows it, its setting
   (`heater.onBelow`), the limits, the site's own value. Two rows with an offset make a band: -0.2 and +0.2.

At the centre the tags are ordinary Modbus devices (`transport: { type: "modbus", mode: "tcp", host, port, unitId, ... }`).

## How it behaves

- **The centre speaks** - its value, within `min` / `max`; outside - the nearest limit and a warning.
- **The centre is silent** for `silentAfterS` - its last wish holds for `holdMin`, then `own` comes back. Heard is any
  request to the server, so the centre has to read at least one tag more often than that: a process there uses it, or its
  logging is on. A restart of the centre is usually shorter than the hold.
- **It is back** - the value in the device is used again at once.
- **A person here** may change the setting: it stays until the value changes next. The command log shows both.
