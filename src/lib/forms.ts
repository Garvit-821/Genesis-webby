import { useState } from 'react'
import { track } from './analytics'
import { scrollToY } from './scroll'

export type FormType = 'contact' | 'partner' | 'collaborate' | 'work_with_us' | 'delhi_interest'

const ENDPOINT = import.meta.env.VITE_FORMS_ENDPOINT || '/api/submit-form'
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const HONEYPOT = 'company_website_confirm'
export const PHONE_CHARS_RE = /^\+?[\d\s()-]+$/
/** A web address with or without https://, e.g. genesishacks.com or https://lu.ma/x. */
export const URL_RE = /^(https?:\/\/)?[^\s/?#.]+(\.[^\s/?#.]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i

/*
 * One validator set for every form. Each returns an error message or '' when the value is fine.
 * Empty and malformed input get different messages, so people know what to fix.
 */
type Rule = { required?: boolean; empty?: string }

export function checkEmail(value: string, { required = true, empty = 'Add an email we can reply to.' }: Rule = {}) {
  const v = value.trim()
  if (!v) return required ? empty : ''
  return EMAIL_RE.test(v) ? '' : 'That email doesn’t look right. Check for a typo, like name@example.com.'
}

export function checkPhone(value: string, { required = false, empty = 'Add a phone or WhatsApp number.' }: Rule = {}) {
  const v = value.trim()
  if (!v) return required ? empty : ''
  if (!PHONE_CHARS_RE.test(v)) return 'Use digits, spaces, + or - only.'
  const digits = v.replace(/\D/g, '').length
  if (digits < 8) return 'That number looks too short. Include the area or country code.'
  if (digits > 15) return 'That number looks too long.'
  return ''
}

export function checkUrl(value: string, { required = false, empty = 'Add a link.' }: Rule = {}) {
  const v = value.trim()
  if (!v) return required ? empty : ''
  return URL_RE.test(v) ? '' : 'That link doesn’t look right. Try something like https://example.com.'
}

/** Drops empty messages, so `Object.keys(errs).length` means "has errors". */
export function compact(errs: Record<string, string | false | undefined>) {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(errs)) if (v) out[k] = v
  return out
}

/** Stable DOM id for a field, so the error summary can link to it. */
export const fieldId = (name: string) => `f-${name}`

/** After a failed submit: scroll to and focus the first invalid field (WCAG 3.3.1, 2.4.3). */
export function focusFirstInvalid(form: HTMLFormElement | null) {
  if (!form) return
  // Wait for React to paint the error state.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const el = form.querySelector<HTMLElement>('[aria-invalid="true"], [data-invalid] input')
      if (!el) return
      scrollToY(el, { offset: -140, immediate: true })
      el.focus({ preventScroll: true })
    }),
  )
}

const MESSAGES: Record<string, string> = {
  network: 'We could not reach our server. Check your connection, or email partner@genesishacks.com.',
  rate_limited: 'Too many tries in a short time. Wait a few minutes, or email partner@genesishacks.com.',
  unavailable: 'The form is not connected yet. Email partner@genesishacks.com and we will reply within 2 business days.',
  attachment_too_large: 'That file is over 3 MB. Attach a smaller one or email it to us.',
  attachment_type: 'Attach a PDF, PPT or PPTX file.',
  invalid_email: 'Our server could not accept that email address. Check it for a typo.',
  invalid_name: 'Add your name (up to 200 characters).',
  invalid_phone: 'That phone number is too long. Use digits, spaces, + or - only.',
  default: 'Something went wrong on our side. Try again, or email partner@genesishacks.com.',
}
/** Server error codes (api/submit-form.js) that share a message above. */
const ALIASES: Record<string, string> = {
  too_many_submissions: 'rate_limited',
  no_provider: 'unavailable',
  attachment_invalid: 'attachment_type',
  body_too_large: 'attachment_too_large',
}

/**
 * Posts to the same /api/submit-form contract the previous site used (Supabase + Sheets +
 * Resend on Vercel), so the team's inbox and sheet keep working unchanged.
 */
export async function submitForm(formType: FormType, data: Record<string, unknown>) {
  let res: Response
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...data, formType, page: window.location.pathname, submittedAt: new Date().toISOString() }),
    })
  } catch {
    return { ok: false as const, message: MESSAGES.network }
  }
  if (res.ok) {
    track('form_submit', { form: typeof data.application === 'string' ? data.application : formType })
    return { ok: true as const }
  }
  let code = res.status === 429 ? 'rate_limited' : res.status === 404 || res.status === 405 ? 'unavailable' : 'default'
  try {
    const body = await res.json()
    const err = body?.error && (ALIASES[body.error] ?? body.error)
    if (err && MESSAGES[err]) code = err
  } catch {
    /* non-JSON error page */
  }
  return { ok: false as const, message: MESSAGES[code] }
}

export function readAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] || '')
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

export type Status = 'idle' | 'submitting' | 'success' | 'error'

/** Small form-state helper: values, per-field errors, status and the server message. */
export function useForm<T extends Record<string, unknown>>(initial: T) {
  const [values, setValues] = useState<T>(initial)
  const [errors, setErrors] = useState<Partial<Record<keyof T, string>>>({})
  const [status, setStatus] = useState<Status>('idle')
  const [alert, setAlert] = useState('')
  const set = <K extends keyof T>(key: K, value: T[K]) => {
    setValues((v) => ({ ...v, [key]: value }))
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }))
  }
  const toggle = <K extends keyof T>(key: K, item: string) => {
    const list = (values[key] as unknown as string[]) || []
    set(key, (list.includes(item) ? list.filter((x) => x !== item) : [...list, item]) as unknown as T[K])
  }
  return { values, set, toggle, errors, setErrors, status, setStatus, alert, setAlert, reset: () => setValues(initial) }
}
