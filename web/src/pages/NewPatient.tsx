import { Modal, Title } from '@mantine/core'
import { useMediaQuery } from '@mantine/hooks'
import { useNavigate, useSearchParams } from 'react-router'
import { PatientForm } from '../components/PatientForm'

export function NewPatient() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const mobile = useMediaQuery('(max-width: 48em)')
  const close = () => navigate({ pathname: '/patients', search: params.toString() })

  return (
    <Modal
      opened
      onClose={close}
      size="lg"
      fullScreen={mobile}
      title={<Title order={3}>New patient</Title>}
    >
      <PatientForm
        onCancel={close}
        onSaved={(patient) =>
          navigate(
            { pathname: `/patients/${patient.id}`, search: params.toString() },
            { replace: true },
          )
        }
      />
    </Modal>
  )
}
