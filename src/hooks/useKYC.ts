// src/hooks/useKYC.ts — flujo de 6 pasos: wallet → datos → consentimiento → cédula → selfie → passport
import { useState, useEffect } from 'react'
import {
  getConsentText, postConsent, uploadDocument, uploadSelfie,
  type ConsentText,
} from '../lib/api'

export interface PersonalData { nombre: string; cedula: string; correo: string; ciudad: string }

const EMPTY: PersonalData = { nombre: '', cedula: '', correo: '', ciudad: '' }

export function useKYC() {
  const [step, setStep] = useState(1)
  const [loading, setLoading] = useState(false)
  const [elapsed, setElapsed] = useState(0) // segundos en espera (spin-up de Render)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<PersonalData>(EMPTY)
  const [consent, setConsent] = useState<ConsentText | null>(null)
  const [docData, setDocData] = useState<any>(null)
  const [passport, setPassport] = useState<any>(null)

  useEffect(() => {
    if (!loading) { setElapsed(0); return }
    const t = setInterval(() => setElapsed(s => s + 1), 1000)
    return () => clearInterval(t)
  }, [loading])

  async function run(fn: () => Promise<void>) {
    setLoading(true); setError(null)
    try { await fn() }
    catch (e: any) { setError(e.message || 'Error inesperado') }
    finally { setLoading(false) }
  }

  function reset() {
    setStep(1); setLoading(false); setError(null)
    setData(EMPTY); setConsent(null); setDocData(null); setPassport(null)
  }

  // Paso 1 → 2 (tras conectar wallet)
  function goToData() { setStep(2) }

  // Paso 2 → 3: guarda datos y descarga el texto del consentimiento
  function submitData(d: PersonalData) {
    setData(d)
    return run(async () => {
      setConsent(await getConsentText())
      setStep(3)
    })
  }

  // Paso 3 → 4: firma tipeada
  function submitConsent(signature: string) {
    return run(async () => {
      if (!consent) throw new Error('Texto de consentimiento no cargado')
      await postConsent({
        nombre: data.nombre,
        correo: data.correo,
        ciudad: data.ciudad,
        cedula: data.cedula,
        textVersion: consent.version,
        signatureMethod: 'typed',
        signatureData: signature,
      })
      setStep(4)
    })
  }

  // Paso 4 → 5
  function submitDocument(file: File) {
    return run(async () => {
      setDocData(await uploadDocument(file, data.cedula))
      setStep(5)
    })
  }

  // Paso 5 → 6
  function submitSelfie(docFile: File, selfie: File) {
    return run(async () => {
      setPassport(await uploadSelfie(docFile, selfie, data.cedula, data.correo))
      setStep(6)
    })
  }

  return {
    step, loading, elapsed, error, data, consent, docData, passport,
    goToData, submitData, submitConsent, submitDocument, submitSelfie,
    clearError: () => setError(null), reset,
  }
}
