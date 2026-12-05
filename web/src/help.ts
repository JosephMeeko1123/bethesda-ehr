import { createContext } from 'react'

/** The help modal, reachable from anywhere inside the layout (e.g. the patient chart's ? button). */
export const HelpContext = createContext<{ open: () => void; opened: boolean }>({
  open: () => {},
  opened: false,
})

/**
 * When Help last closed. One Escape press can reach both Help and the chart beneath it, so the
 * chart ignores a close that arrives in the same moment Help closed.
 */
export const helpClosed = { at: 0 }
