const configuredApiURL = import.meta.env.VITE_API_URL?.replace(/\/$/, '')
export const API_BASE_URL = configuredApiURL ? `${configuredApiURL}/api/v1` : '/api/v1'

type ApiErrorPayload = { error?: string }

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

function cookie(name: string) {
  const prefix = `${encodeURIComponent(name)}=`
  const value = document.cookie.split('; ').find((entry) => entry.startsWith(prefix))
  return value ? decodeURIComponent(value.slice(prefix.length)) : ''
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase()
  const headers = new Headers(init.headers)

  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    const csrfToken = cookie('csrf_token')
    if (csrfToken) headers.set('X-CSRF-Token', csrfToken)
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    method,
    headers,
    credentials: 'include',
  })

  if (!response.ok) {
    let payload: ApiErrorPayload = {}
    try { payload = await response.json() as ApiErrorPayload } catch { /* response has no JSON body */ }
    throw new ApiError(payload.error || `Request failed with status ${response.status}`, response.status)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}
