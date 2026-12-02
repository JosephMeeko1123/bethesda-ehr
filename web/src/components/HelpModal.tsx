import { Kbd, List, Modal, Stack, Table, Text, Title } from '@mantine/core'

const SHORTCUTS: [string[], string][] = [
  [['/'], 'Jump to patient search'],
  [['Esc'], 'Clear the search, or close a patient chart'],
  [['O'], 'Overview tab (in a patient chart)'],
  [['N'], 'Notes tab, ready to write'],
  [['Ctrl', 'Enter'], 'Save the note (⌘ Enter on Mac)'],
  [['?'], 'Open this help'],
]

export function HelpModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={<Title order={3}>Using Bethesda EHR</Title>}
      size="lg"
    >
      <Stack gap="lg">
        <div>
          <Title order={5} mb={4}>
            Finding a patient
          </Title>
          <Text size="sm">
            Type anything you can see: a name, a date, an age, a status, or words from a note.
            Matches are highlighted, and when a note is the reason a patient appears, it’s shown
            under their name.
          </Text>
        </div>
        <div>
          <Title order={5} mb={4}>
            Patient chart
          </Title>
          <List size="sm" spacing={4}>
            <List.Item>Allergies and conditions stay visible at the top of every tab.</List.Item>
            <List.Item>
              Statuses: Active (seen regularly), Critical (needs close follow-up), Inactive (no
              longer seen here).
            </List.Item>
            <List.Item>
              A note’s time follows the clock until you change it. Archived notes are kept and can
              be shown again.
            </List.Item>
          </List>
        </div>
        <div>
          <Title order={5} mb={4}>
            Keyboard shortcuts
          </Title>
          <Table verticalSpacing={6}>
            <Table.Tbody>
              {SHORTCUTS.map(([keys, action]) => (
                <Table.Tr key={action}>
                  <Table.Td w={140}>
                    {keys.map((k, i) => (
                      <span key={k}>
                        {i > 0 && ' + '}
                        <Kbd size="sm">{k}</Kbd>
                      </span>
                    ))}
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{action}</Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </div>
      </Stack>
    </Modal>
  )
}
