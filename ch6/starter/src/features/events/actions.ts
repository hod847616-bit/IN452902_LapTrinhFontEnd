'use server'

import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { isApiError } from '../../shared/api/api-error'
import { serverFetch } from '../../shared/api/server-fetch'
import { getSession } from '../auth/session.server'
import { eventDtoSchema } from './dto/event.dto'
import { eventFormSchema, type EventFormInput } from './model/event-form.schema'
import { eventFormFieldFromDto, toCreateEventDto } from './model/event.mapper'

export type EventFormState = {
  message?: string
  fieldErrors?: Partial<Record<keyof EventFormInput, string>>
  values?: Record<string, string>
}

export async function createEventAction(_prev: EventFormState, formData: FormData): Promise<EventFormState> {
  const session = await getSession()
  if (session?.role !== 'Admin') {
    return { message: 'Chỉ Admin được tạo sự kiện.' }
  }

  const values = {
    title: String(formData.get('title') ?? ''),
    description: String(formData.get('description') ?? ''),
    clubId: String(formData.get('clubId') ?? ''),
    location: String(formData.get('location') ?? ''),
    startAt: String(formData.get('startAt') ?? ''),
    capacity: String(formData.get('capacity') ?? ''),
  }

  const startAtWithZone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(values.startAt)
    ? `${values.startAt}:00+07:00`
    : values.startAt

  const parsed = eventFormSchema.safeParse({
    ...values,
    startAt: startAtWithZone,
    capacity: values.capacity === '' ? Number.NaN : Number(values.capacity),
  })

  if (!parsed.success) {
    const flat = z.flattenError(parsed.error).fieldErrors
    const fieldErrors: EventFormState['fieldErrors'] = {}
    for (const key of ['title', 'description', 'clubId', 'location', 'startAt', 'capacity'] as const) {
      if (flat[key]?.[0]) fieldErrors[key] = flat[key][0]
    }
    return { fieldErrors, values }
  }

  try {
    await serverFetch('/api/events', eventDtoSchema, {
      method: 'POST',
      body: toCreateEventDto(parsed.data),
      token: session.token,
    })
  } catch (error) {
    if (isApiError(error)) {
      const fieldErrors: EventFormState['fieldErrors'] = {}
      for (const [dtoField, msg] of Object.entries(error.fieldErrors)) {
        const formField = eventFormFieldFromDto[dtoField as keyof typeof eventFormFieldFromDto]
        if (formField) fieldErrors[formField] = msg
      }
      return { message: error.message, fieldErrors, values }
    }
    throw error
  }

  updateTag('events')
  redirect('/admin/events')
}

// Mẫu: Server Action xoá sự kiện (kiểm quyền → gọi API → updateTag)
export async function deleteEventAction(eventId: string): Promise<void> {
  const session = await getSession()
  if (session?.role !== 'Admin') throw new Error('Chỉ Admin được xoá sự kiện.')
  await serverFetch(`/api/events/${eventId}`, undefined, { method: 'DELETE', token: session.token })
  updateTag('events')
}
