import React from 'react'

export const limitsOf = ({ warnBelow }) => ({ min: 0, max: 40, warnLow: warnBelow })

// 24 x 24, strokes only: the gauge gives them the text's colour
export const thermometer = <path d="M14 13.5V5a2.5 2.5 0 0 0-5 0v8.5a4.5 4.5 0 1 0 5 0z" />
