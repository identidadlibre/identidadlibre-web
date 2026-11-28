// src/lib/api.ts — cliente del backend NestJS (tokenids-backend)
const BASE = import.meta.env.VITE_API_URL

async function parse(res: Response) {
  if (!res.ok) {
    let msg = await res.text()
    try { const j = JSON.parse(msg); msg = Array.isArray(j.message) ? j.message.join(', ') : (j.message || msg) } catch {}
    throw new Error(msg || `Error ${res.status}`)
  }
  return res.json()
}

export interface ConsentText { version: string; hash: string; text: string }

export interface ConsentPayload {
  nombre: string
  correo: string
  ciudad: string
  cedula: string
  textVersion: string
  signatureMethod: 'typed'
  signatureData: string
}

export async function getConsentText(): Promise<ConsentText> {
  return parse(await fetch(`${BASE}/consents/text`))
}

export async function postConsent(data: ConsentPayload) {
  return parse(await fetch(`${BASE}/consents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }))
}

export async function uploadDocument(file: File, cedula: string) {
  const fd = new FormData()
  fd.append('document', file)
  fd.append('cedula', cedula)
  return parse(await fetch(`${BASE}/kyc/document`, { method: 'POST', body: fd }))
}

export async function uploadSelfie(docFile: File, selfieFile: File, cedula: string, email: string) {
  const fd = new FormData()
  fd.append('document', docFile)
  fd.append('selfie', selfieFile)
  fd.append('cedula', cedula)
  fd.append('email', email)
  return parse(await fetch(`${BASE}/kyc/selfie`, { method: 'POST', body: fd }))
}
