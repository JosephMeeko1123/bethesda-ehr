import { Button, Modal, Stack, Text } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { ChartFooter, ChartTitle, ClinicalStrip, PatientFields } from '../components/Chart'
import { notifySaved, usePatientForm } from '../patientForm'

/** "Ann Lee" → Ann / Lee; "Lee, Ann" (how the list shows names) → Ann / Lee. */
function nameFrom(typed: string) {
  const [before, after] = typed.split(',', 2).map((part) => part.trim().replace(/\s+/g, ' '))
  const [first, last] =
    after === undefined
      ? [before.split(' ')[0], before.split(' ').slice(1).join(' ')]
      : [after, before]
  return /^\p{L}/u.test(first) ? { first_name: first, last_name: last } : undefined
}

/** A blank chart in edit mode: adding a patient looks like the chart they'll get. */
export function NewPatient() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const mobile = useMediaQuery('(max-width: 48em)')
  // Coming from a search that found nobody: start with the name that was typed.
  const typed: string = useLocation().state?.name ?? ''
  const { form, save, submit, saveError } = usePatientForm(undefined, nameFrom(typed))
  const close = () => navigate({ pathname: '/patients', search: params.toString() })

  return (
    <Modal
      opened
      onClose={close}
      size="xl"
      fullScreen={mobile}
      radius="md"
      withCloseButton={false}
      closeOnEscape={false}
      closeOnClickOutside={false}
      title={<ChartTitle values={form.values} />}
      styles={{ header: { alignItems: 'flex-start' }, title: { flex: 1 } }}
    >
      <Stack gap="lg">
        <ClinicalStrip values={form.values} form={form} />
        <PatientFields values={form.values} form={form} />
        <ChartFooter
          left={
            saveError && (
              <Text size="xs" c="heart.8">
                {saveError}
              </Text>
            )
          }
          right={
            <>
              <Button size="xs" variant="default" onClick={close}>
                Cancel
              </Button>
              <Button
                size="xs"
                loading={save.isPending}
                onClick={submit((patient) => {
                  notifySaved(`Added ${patient.first_name} ${patient.last_name}`)
                  navigate(
                    { pathname: `/patients/${patient.id}`, search: params.toString() },
                    { replace: true },
                  )
                })}
              >
                Add patient
              </Button>
            </>
          }
        />
      </Stack>
    </Modal>
  )
}
