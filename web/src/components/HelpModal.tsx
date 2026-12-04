import { Kbd, List, Modal, Stack, Table, Text, Title } from '@mantine/core'

const SHORTCUTS: [string[], string][] = [
  [['/'], 'Jump to patient search (Ctrl K or ⌘ K works too)'],
  [['Esc'], 'Clear the search, or close a patient chart (not while editing)'],
  [['O'], 'Patient chart: Overview tab'],
  [['N'], 'Patient chart: Notes tab, cursor in a new note'],
  [['S'], 'Patient chart: Summary tab'],
  [['Ctrl', 'Enter'], 'Save the note (⌘ Enter on Mac)'],
  [['Tab'], 'Editing a chart: next field (first name is focused when editing starts)'],
  [['Enter'], 'Adding an allergy or condition: add it (a comma adds several)'],
  [['Esc'], 'Adding an allergy or condition: close the box without adding'],
  [['?'], 'Open this help'],
]

export function HelpModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={<Title order={3}>Using Bethesda EHR</Title>}
      size="lg"
      zIndex={300} // above the patient chart, which can open it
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
            <List.Item>
              The list reads Last, First (sorted by last name); the chart reads First Last.
              Allergies and conditions stay visible on every tab.
            </List.Item>
            <List.Item>
              New patient is at the top right of every page (or offered when a search finds nobody).
              In a chart, Edit (bottom right) makes the fields editable in place; Save or Cancel
              sits in the same spot. Archive is bottom left. Notes and Summary wait until you save
              or cancel.
            </List.Item>
            <List.Item>
              Status is the patient’s standing with the practice: Active (a current patient),
              Inactive (moved, transferred or not seen in 3 years; still listed) or Deceased. Hover
              the ? next to a status for details.
            </List.Item>
            <List.Item>
              Archived and deceased charts are read-only: notes can’t be added or archived.
            </List.Item>
            <List.Item>
              Archive is for charts that shouldn’t be in the list, like a duplicate or one made by
              mistake. They’re kept: choose the Archived filter, open the patient and click Restore.
            </List.Item>
            <List.Item>
              The Summary tab sums up the chart. With a working Anthropic key it’s written by Claude
              (labeled); without a key, or if the call fails, a template writes it. It updates when
              notes change.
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
