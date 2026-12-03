import { createContext } from 'react'

/** The help modal, reachable from anywhere inside the layout (e.g. the patient chart's ? button). */
export const HelpContext = createContext<{ open: () => void; opened: boolean }>({
  open: () => {},
  opened: false,
})
