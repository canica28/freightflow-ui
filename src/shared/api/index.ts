const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8083'
).replace(/\/$/, '')

const TOKEN_KEY = 'freightflow-auth-token'

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token: string) {
  try {
    localStorage.setItem(TOKEN_KEY, token)
  } catch {
    // ignore storage error
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage error
  }
}

export class ApiError extends Error {
  status: number
  fieldErrors?: Record<string, string>

  constructor(status: number, message: string, fieldErrors?: Record<string, string>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export function buildApiUrl(path: string, attachToken = false): string {
  const base = /^https?:\/\//i.test(path)
    ? path
    : `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  if (!attachToken) return base
  const token = getAuthToken()
  if (!token) return base
  const sep = base.includes('?') ? '&' : '?'
  return `${base}${sep}token=${encodeURIComponent(token)}`
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAuthToken()
  const res = await fetch(buildApiUrl(path), {
    ...init,
    headers: {
      ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  })

  if (!res.ok) {
    if (res.status === 401 && !path.includes('/api/auth/login')) {
      clearAuthToken()
      window.dispatchEvent(new Event('freightflow:unauthorized'))
    }
    let message = `Request failed (${res.status})`
    let fieldErrors: Record<string, string> | undefined
    try {
      const problem = (await res.json()) as {
        detail?: string
        title?: string
        message?: string
        errors?: Record<string, string>
      }
      if (problem.detail) message = problem.detail
      else if (problem.message) message = problem.message
      else if (problem.title) message = problem.title
      if (problem.errors) fieldErrors = problem.errors
    } catch {
      // response was not JSON
    }
    throw new ApiError(res.status, message, fieldErrors)
  }

  if (res.status === 204) {
    return undefined as T
  }

  return (await res.json()) as T
}

export function apiGet<T>(path: string) {
  return request<T>(path, { method: 'GET' })
}

export function apiPost<T>(path: string, body: unknown) {
  return request<T>(path, { method: 'POST', body: JSON.stringify(body) })
}

export function apiPut<T>(path: string, body: unknown) {
  return request<T>(path, { method: 'PUT', body: JSON.stringify(body) })
}

export function apiPatch<T>(path: string, body: unknown) {
  return request<T>(path, { method: 'PATCH', body: JSON.stringify(body) })
}

export function apiDelete(path: string) {
  return request<void>(path, { method: 'DELETE' })
}

export const get = apiGet
export const post = apiPost
