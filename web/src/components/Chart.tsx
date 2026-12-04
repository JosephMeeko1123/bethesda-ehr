/**
 * The patient chart. Every editable value sits in the same input box whether you're reading or
 * editing: reading hides the box's border and fill, editing shows them. Nothing moves when you
 * click Edit. New patient uses the same layout, empty and in edit mode.
 */
import {
  ActionIcon,
  Badge,
  CloseButton,
  Group,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
  Tooltip,
  type SelectProps,
  type TextInputProps,
} from '@mantine/core'
import {
  IconAlertTriangle,
  IconCalendar,
  IconCalendarCheck,
  IconCheck,
  IconDroplet,
  IconHelpCircle,
  IconMail,
  IconMapPin,
  IconPhone,
  IconPlus,
  IconStethoscope,
  IconUser,
  IconX,
} from '@tabler/icons-react'
import { useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { DateInput } from '@mantine/dates'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import { PatientAvatar } from './PatientAvatar'
import type { PatientInput } from '../api'
import { ageFrom, formatDate } from '../format'
import {
  ARCHIVED_HELP,
  BLOOD_TYPES,
  SEXES,
  STATUSES,
  US_STATES,
  sexLabel,
  statusMeta,
} from '../labels'
import { isRealDate, oldestDob, today, type PatientFormApi } from '../patientForm'

type Section = { values: PatientInput; form?: PatientFormApi }
type Field = keyof PatientInput

const LABEL = {
  label: {
    fontSize: 'var(--mantine-font-size-xs)',
    fontWeight: 600,
    textTransform: 'uppercase' as const,
    color: 'var(--mantine-color-dimmed)',
    marginBottom: 2,
  },
}
/** Reading: the same box, faintly filled and not focusable. Editing makes it white and outlined. */
const READING = {
  ...LABEL,
  input: {
    borderColor: 'var(--mantine-color-gray-1)',
    backgroundColor: 'var(--mantine-color-gray-0)',
    cursor: 'default',
  },
}
const ICON = { size: 16, stroke: 1.5, color: 'var(--mantine-color-gray-5)' }

/** Footer row: secondary action and message on the left, main actions on the right. */
export function ChartFooter({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <Group
      justify="space-between"
      gap="xs"
      pt="sm"
      mt="md"
      wrap="nowrap"
      style={{ borderTop: '1px solid var(--mantine-color-gray-2)' }}
    >
      <Group gap="xs">{left}</Group>
      <Group gap="xs" wrap="nowrap">
        {right}
      </Group>
    </Group>
  )
}

/** A text value: an input while editing, the same box read-only (showing `shown`) otherwise. */
function TextField({
  field,
  label,
  shown,
  editor,
  leftSection,
  ...input
}: {
  field: Field
  label: ReactNode
  shown?: string | null
  editor?: PatientFormApi
} & TextInputProps) {
  return editor ? (
    <TextInput
      id={`patient-${field}`}
      label={label}
      styles={LABEL}
      leftSection={leftSection}
      {...input}
      {...editor.getInputProps(field)}
    />
  ) : (
    <TextInput
      label={label}
      styles={READING}
      leftSection={leftSection}
      readOnly
      tabIndex={-1}
      value={shown ?? ''}
      placeholder="—"
    />
  )
}

/** A choice: a dropdown while editing, the same box read-only otherwise. */
function ChoiceField({
  field,
  label,
  shown,
  editor,
  leftSection,
  ...select
}: {
  field: Field
  label: ReactNode
  shown?: string | null
  editor?: PatientFormApi
} & SelectProps) {
  return editor ? (
    <Select
      id={`patient-${field}`}
      label={label}
      styles={LABEL}
      leftSection={leftSection}
      {...editor.getInputProps(field)}
      {...select}
    />
  ) : (
    <TextInput
      label={label}
      styles={READING}
      leftSection={leftSection}
      readOnly
      tabIndex={-1}
      value={shown ?? ''}
      placeholder="—"
    />
  )
}

dayjs.extend(customParseFormat)
const TYPED_DATES = [
  'MMM D, YYYY',
  'MMMM D, YYYY',
  'MMM D YYYY',
  'M/D/YYYY',
  'YYYY-MM-DD',
  'M-D-YYYY',
]
/** Typed dates: "Mar 14, 1951", "3/14/1951" or "1951-03-14". Anything else is rejected. */
const parseTyped = (text: string) => {
  const date = dayjs(text.trim(), TYPED_DATES, true)
  return date.isValid() ? date.format('YYYY-MM-DD') : null
}

/** A date in the app's format ("Mar 14, 1951") both ways: a date picker while editing. */
function DateField({
  field,
  label,
  shown,
  editor,
  min,
  max,
  clearable,
  leftSection,
}: {
  field: 'dob' | 'last_visit'
  label: string
  shown: string
  editor?: PatientFormApi
  min?: string
  max: string
  clearable?: boolean
  leftSection?: ReactNode
}) {
  const value = editor?.values[field] ?? ''
  const saved = editor?.getInitialValues()[field] ?? ''
  // While the typed text isn't a real date, the picker holds the saved date and the input keeps
  // the text (fixOnBlur off), so the person sees what they typed next to the error.
  const picked = !value || isRealDate(value) ? value : isRealDate(saved) ? saved : ''
  return editor ? (
    <DateInput
      id={`patient-${field}`}
      label={label}
      styles={LABEL}
      valueFormat="MMM D, YYYY"
      leftSection={leftSection}
      dateParser={parseTyped}
      placeholder="Mar 14, 1951"
      minDate={min}
      maxDate={max}
      clearable={clearable}
      value={picked || null}
      fixOnBlur={false}
      onChange={(value) => editor.setFieldValue(field, value ?? '')}
      onBlur={(e) => {
        // A date that can't exist ("Feb 30, 1951") is kept as typed so validation flags it,
        // instead of the picker quietly putting the old date back.
        const typed = e.currentTarget.value.trim()
        if (typed && !parseTyped(typed)) editor.setFieldValue(field, typed)
        editor.validateField(field)
      }}
      error={editor.errors[field]}
    />
  ) : (
    <TextInput
      label={label}
      styles={READING}
      leftSection={leftSection}
      readOnly
      tabIndex={-1}
      value={shown}
      placeholder="—"
    />
  )
}

function StatusHelp() {
  return (
    <Tooltip
      multiline
      w={300}
      withArrow
      events={{ hover: true, focus: true, touch: true }}
      label={
        <Stack gap={6}>
          {STATUSES.map((s) => (
            <Text key={s.value} size="xs">
              <b>{s.label}:</b> {s.help}
            </Text>
          ))}
          <Text size="xs">{ARCHIVED_HELP}</Text>
        </Stack>
      }
    >
      <ThemeIcon
        variant="transparent"
        c="dimmed"
        size={16}
        role="img"
        aria-label="What statuses mean"
        style={{ cursor: 'help' }}
      >
        <IconHelpCircle size={14} />
      </ThemeIcon>
    </Tooltip>
  )
}

/** Name, status and date of birth as they read; while editing, it follows what's typed. */
export function ChartTitle({
  values,
  archived,
  id,
  onZoom,
}: {
  values: PatientInput
  archived?: boolean
  id?: number
  onZoom?: (open: boolean) => void
}) {
  const meta = statusMeta(values.status)
  const name = `${values.first_name} ${values.last_name}`.trim()
  const dobValid = values.dob >= oldestDob() && values.dob <= today()
  return (
    <Group gap="sm" wrap="nowrap" align="center">
      {id ? (
        <PatientAvatar id={id} sex={values.sex} name={name} size={48} zoomable onZoom={onZoom} />
      ) : (
        <ThemeIcon size={48} radius="xl" variant="light" aria-hidden>
          <IconUser size={24} />
        </ThemeIcon>
      )}
      <div>
        <Group gap="xs" wrap="wrap" align="center">
          <Title order={3} c={name ? 'bethesda.9' : 'dimmed'} lh={1.3}>
            {name || 'New patient'}
          </Title>
          <Badge color={meta.color} variant="filled" size="sm" autoContrast>
            {meta.label}
          </Badge>
          {archived && (
            <Badge color="gray.7" variant="outline" size="sm">
              Archived
            </Badge>
          )}
        </Group>
        <Text size="sm" c="dimmed" mih={20}>
          {values.dob && dobValid ? `${formatDate(values.dob)} · ${ageFrom(values.dob)} yrs` : ''}
        </Text>
      </div>
    </Group>
  )
}

/**
 * Items as badges. While editing, each gets an ×, and + opens a small input: Enter (or a comma)
 * adds what's typed, ✓ adds it too, and × or Esc closes the input without adding.
 */
function TagList({
  noun,
  items,
  color,
  form,
  field,
}: {
  noun: string
  items: string[]
  color: string
  form?: PatientFormApi
  field: 'allergies' | 'conditions'
}) {
  const [draft, setDraft] = useState('')
  const [adding, setAdding] = useState(false)
  const hue = color.split('.')[0]
  const addAll = (text: string) => {
    const next = [...items]
    for (const raw of text.split(',')) {
      const item = raw.trim().replace(/\s+/g, ' ')
      if (item && !next.some((i) => i.toLowerCase() === item.toLowerCase())) next.push(item)
    }
    if (next.length > items.length) form!.setFieldValue(field, next)
  }
  const close = () => {
    setDraft('')
    setAdding(false)
  }
  const keepFocus = (e: MouseEvent) => e.preventDefault() // so the input's blur doesn't fire first

  return (
    <>
      {items.map((item) => (
        <Badge
          key={item}
          color={color}
          variant="outline"
          tt="none"
          size="md"
          pr={form ? 2 : undefined}
          rightSection={
            form && (
              <CloseButton
                size="xs"
                c={color}
                aria-label={`Remove ${item}`}
                onClick={() =>
                  form.setFieldValue(
                    field,
                    items.filter((i) => i !== item),
                  )
                }
              />
            )
          }
        >
          {item}
        </Badge>
      ))}
      {form &&
        (adding ? (
          <TextInput
            size="xs"
            w={200}
            maxLength={500}
            placeholder={`Add ${noun}`}
            aria-label={`Add ${noun}`}
            autoFocus
            styles={{
              input: {
                height: 20,
                minHeight: 20,
                borderColor: `var(--mantine-color-${hue}-4)`,
                '--input-bd-focus': `var(--mantine-color-${hue}-6)`,
              } as CSSProperties,
            }}
            value={draft}
            onChange={(e) => {
              const text = e.currentTarget.value
              if (!text.includes(',')) return setDraft(text)
              const parts = text.split(',')
              addAll(parts.slice(0, -1).join(','))
              setDraft(parts.at(-1)!.trimStart())
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                addAll(draft)
                setDraft('')
              }
              if (e.key === 'Escape') {
                e.stopPropagation()
                close()
              }
            }}
            onBlur={() => {
              addAll(draft)
              close()
            }}
            error={form.errors[field]}
            rightSectionWidth={44}
            rightSection={
              <Group gap={2} wrap="nowrap">
                <Tooltip label="Add (Enter)" openDelay={300}>
                  <ActionIcon
                    size={16}
                    variant="subtle"
                    color={hue}
                    aria-label={`Add this ${noun}`}
                    onMouseDown={keepFocus}
                    onClick={() => {
                      addAll(draft)
                      setDraft('')
                    }}
                  >
                    <IconCheck size={12} />
                  </ActionIcon>
                </Tooltip>
                <Tooltip label="Close (Esc)" openDelay={300}>
                  <ActionIcon
                    size={16}
                    variant="subtle"
                    color="gray"
                    aria-label="Close without adding"
                    onMouseDown={keepFocus}
                    onClick={close}
                  >
                    <IconX size={12} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            }
          />
        ) : (
          <Tooltip label={`Add ${noun}`} openDelay={300}>
            <ActionIcon
              size={20}
              variant="light"
              color={hue}
              radius="xl"
              aria-label={`Add ${noun}`}
              onClick={() => setAdding(true)}
            >
              <IconPlus size={14} />
            </ActionIcon>
          </Tooltip>
        ))}
      {form?.errors[field] && !adding && (
        <Text size="xs" c="heart.8" w="100%">
          {form.errors[field]}
        </Text>
      )}
      {!form && !items.length && (
        <Badge color="gray" variant="light" size="md">
          N/A
        </Badge>
      )}
    </>
  )
}

/** Allergies and conditions stay visible on every tab, side by side. */
export function ClinicalStrip({ values, form }: Section) {
  const flagged = values.allergies.length > 0
  return (
    <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
      <Group gap={6} align="center" wrap="wrap" mih={26}>
        <Group gap={4} wrap="nowrap">
          <IconAlertTriangle
            size={16}
            color={`var(--mantine-color-${flagged ? 'heart-8' : 'gray-5'})`}
          />
          <Text size="xs" fw={700} tt="uppercase" c={flagged ? 'heart.8' : 'dimmed'}>
            Allergies
          </Text>
        </Group>
        <TagList
          noun="allergy"
          field="allergies"
          items={values.allergies}
          color="heart.8"
          form={form}
        />
      </Group>
      <Group gap={6} align="center" wrap="wrap" mih={26}>
        <Group gap={4} wrap="nowrap">
          <IconStethoscope size={16} color="var(--mantine-color-bethesda-7)" />
          <Text size="xs" fw={700} tt="uppercase" c="bethesda.7">
            Conditions
          </Text>
        </Group>
        <TagList
          noun="condition"
          field="conditions"
          items={values.conditions}
          color="bethesda.7"
          form={form}
        />
      </Group>
    </SimpleGrid>
  )
}

/**
 * Demographics in a fixed grid. Tab moves left to right, top to bottom. Address stays in its
 * parts: state and ZIP are validated, search matches city and ZIP, and claims need them apart.
 */
export function PatientFields({ values, form }: Section) {
  const pick = (data: string[] | { value: string; label: string }[]) => ({ data, editor: form })
  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md" verticalSpacing="sm">
      <TextField
        field="first_name"
        label="First name"
        shown={values.first_name}
        editor={form}
        maxLength={100}
        data-autofocus
      />
      <TextField
        field="last_name"
        label="Last name"
        shown={values.last_name}
        editor={form}
        maxLength={100}
      />
      <DateField
        field="dob"
        leftSection={<IconCalendar {...ICON} />}
        label="Date of birth"
        shown={values.dob && formatDate(values.dob)}
        editor={form}
        min={oldestDob()}
        max={today()}
      />
      <ChoiceField
        field="sex"
        label="Sex"
        shown={values.sex && sexLabel(values.sex)}
        placeholder="Choose"
        allowDeselect={false}
        {...pick(SEXES)}
      />
      <ChoiceField
        field="status"
        label={
          <Group gap={2} component="span" wrap="nowrap">
            Status <StatusHelp />
          </Group>
        }
        shown={statusMeta(values.status).label}
        allowDeselect={false}
        {...pick(STATUSES.map(({ value, label }) => ({ value, label })))}
      />
      <ChoiceField
        field="blood_type"
        leftSection={<IconDroplet {...ICON} />}
        label="Blood type"
        shown={values.blood_type ?? 'Unknown'}
        allowDeselect={false}
        {...pick([...BLOOD_TYPES, 'Unknown'])}
        value={values.blood_type ?? 'Unknown'}
        onChange={(type) => form?.setFieldValue('blood_type', type === 'Unknown' ? null : type)}
      />
      <TextField
        field="phone"
        leftSection={<IconPhone {...ICON} />}
        label="Phone"
        shown={values.phone}
        editor={form}
        type="tel"
        placeholder="(541) 555-0100"
      />
      <TextField
        field="email"
        leftSection={<IconMail {...ICON} />}
        label="Email"
        shown={values.email}
        editor={form}
        type="email"
        placeholder="name@example.com"
      />
      <DateField
        field="last_visit"
        leftSection={<IconCalendarCheck {...ICON} />}
        label="Last visit"
        shown={values.last_visit ? formatDate(values.last_visit) : 'No visits yet'}
        editor={form}
        max={today()}
        clearable
      />
      <TextField
        field="address_line"
        leftSection={<IconMapPin {...ICON} />}
        label="Street"
        shown={values.address_line}
        editor={form}
        maxLength={255}
      />
      <TextField field="city" label="City" shown={values.city} editor={form} maxLength={100} />
      <Group gap="sm" wrap="nowrap" grow align="flex-start">
        <ChoiceField
          field="state"
          label="State"
          shown={values.state}
          placeholder="ST"
          searchable
          {...pick(US_STATES)}
        />
        <TextField
          field="postal_code"
          label="ZIP"
          shown={values.postal_code}
          editor={form}
          maxLength={10}
        />
      </Group>
    </SimpleGrid>
  )
}
