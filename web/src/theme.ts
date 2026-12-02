import { createTheme, type MantineColorsTuple } from '@mantine/core'

const bethesda: MantineColorsTuple = [
  '#e8f1ff',
  '#d0e1ff',
  '#a0c2ff',
  '#6ca1fe',
  '#4186fe',
  '#1f75fe',
  '#0b66f2',
  '#0054d6',
  '#0b4cb4',
  '#123265',
]

const heart: MantineColorsTuple = [
  '#ffebec',
  '#fcd6d7',
  '#f4aaac',
  '#ec7c7f',
  '#e65559',
  '#e5484d',
  '#d93a3f',
  '#c02e33',
  '#ac262b',
  '#961c22',
]

export const theme = createTheme({
  primaryColor: 'bethesda',
  primaryShade: 5,
  colors: { bethesda, heart },
  fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  headings: { fontFamily: 'Manrope, Inter, system-ui, sans-serif', fontWeight: '800' },
  defaultRadius: 'md',
})
