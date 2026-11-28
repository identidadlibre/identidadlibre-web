// src/pages/KYCFlow.tsx — flujo de 6 pasos con consentimiento obligatorio antes del KYC
import { useState, useRef, useEffect } from 'react'
import { useAccount } from 'wagmi'
import { useKYC } from '../hooks/useKYC'
import { ConnectWallet } from '../components/ui/ConnectWallet'
import { RenderSpinUp } from '../components/ui/RenderSpinUp'
import { ErrorMessage } from '../components/ui/ErrorMessage'

const STEPS = ['Wallet', 'Datos', 'Consentimiento', 'Cédula', 'Selfie', 'Passport']

function StepIndicator({ current }: { current: number }) {
  return (
    <div className="flex items-center justify-center gap-1 mb-8">
      {STEPS.map((label, i) => {
        const n = i + 1
        const done = current > n
        const active = current === n
        return (
          <div key={n} className="flex items-center">
            <div className="flex flex-col items-center">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors
                ${done ? 'bg-emerald-600 text-white' : active ? 'bg-emerald-600 text-white ring-4 ring-emerald-100' : 'bg-gray-100 text-gray-400'}`}>
                {done ? '✓' : n}
              </div>
              <span className={`text-xs mt-1 hidden sm:block ${active ? 'text-emerald-700 font-medium' : 'text-gray-400'}`}>
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className={`w-4 sm:w-8 h-0.5 mx-1 mb-5 sm:mb-0 ${done ? 'bg-emerald-400' : 'bg-gray-200'}`} />
            )}
          </div>
        )
      })}
    </div>
  )
}

function UploadCard({ title, hint, file, onSelect, capture = 'environment' }: {
  title: string; hint: string; file: File | null
  onSelect: (f: File) => void; capture?: 'environment' | 'user'
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="border-2 border-dashed border-gray-200 rounded-2xl p-6 sm:p-8 text-center hover:border-emerald-400 transition-colors">
      <input ref={ref} type="file" accept="image/*" capture={capture} className="hidden"
        onChange={e => { const f = e.target.files?.[0]; if (f) onSelect(f) }} />
      <div className="text-3xl mb-3">{file ? '✅' : '📷'}</div>
      <h3 className="font-semibold text-gray-900 mb-1">{title}</h3>
      <p className="text-sm text-gray-400 mb-4">{hint}</p>
      {file && <p className="text-xs text-emerald-700 font-medium mb-3 truncate px-4">{file.name}</p>}
      <button type="button" onClick={() => ref.current?.click()}
        className="w-full sm:w-auto bg-emerald-600 text-white px-6 py-3 rounded-xl text-sm font-medium
          hover:bg-emerald-700 active:scale-95 transition-all min-h-[44px]">
        {file ? 'Cambiar imagen' : 'Seleccionar imagen'}
      </button>
    </div>
  )
}

const inputCls = `w-full border border-gray-200 rounded-xl px-4 py-3 text-base min-h-[44px]
  focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500`
const primaryBtn = `w-full bg-emerald-600 text-white py-4 rounded-2xl text-base sm:text-lg font-semibold
  hover:bg-emerald-700 active:scale-95 transition-all shadow-lg shadow-emerald-200 min-h-[56px]
  disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100`

// Firma simple: el usuario escribe su nombre
function TypedSignature({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        Firma: escribe tu nombre
      </label>
      <input className={`${inputCls} italic font-serif text-lg`} value={value}
        onChange={e => onChange(e.target.value)} autoComplete="off" />
    </div>
  )
}

export default function KYCFlow() {
  const { address, isConnected } = useAccount()
  const kyc = useKYC()
  const { step, loading, elapsed, error, consent, passport } = kyc

  const [form, setForm] = useState({ nombre: '', cedula: '', correo: '', ciudad: '' })
  const [accepted, setAccepted] = useState(false)
  const [signature, setSignature] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [selfieFile, setSelfieFile] = useState<File | null>(null)

  // Wallet conectada → pasar del paso 1 al 2
  useEffect(() => {
    if (isConnected && step === 1) kyc.goToData()
  }, [isConnected, step])

  // Passport listo → guardar y redirigir
  useEffect(() => {
    if (step === 6 && passport) {
      localStorage.setItem('ssi_passport', JSON.stringify(passport))
      window.location.href = '/dashboard'
    }
  }, [step, passport])

  if (!isConnected) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-24 text-center">
        <div className="text-5xl mb-6">🔐</div>
        <h2 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-3">Conecta tu wallet</h2>
        <p className="text-gray-500 mb-8 text-sm sm:text-base">
          Necesitamos tu dirección en Polygon Amoy para generar tu SSI Passport.
        </p>
        <ConnectWallet />
      </div>
    )
  }

  function handleRetry() {
    kyc.reset()
    setForm({ nombre: '', cedula: '', correo: '', ciudad: '' })
    setAccepted(false); setSignature(''); setDocFile(null); setSelfieFile(null)
  }

  const formValid = Object.values(form).every(v => v.trim()) && /\S+@\S+\.\S+/.test(form.correo)

  const fields: { key: keyof typeof form; label: string; type?: string }[] = [
    { key: 'nombre', label: 'Nombre completo' },
    { key: 'cedula', label: 'Número de cédula' },
    { key: 'correo', label: 'Correo electrónico', type: 'email' },
    { key: 'ciudad', label: 'Ciudad' },
  ]

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">Verificación de identidad</h1>
        <p className="text-xs sm:text-sm text-gray-400 font-mono">{address?.slice(0, 6)}...{address?.slice(-4)}</p>
      </div>

      <StepIndicator current={step} />

      {loading && <RenderSpinUp title="Conectando con el servidor..." elapsed={elapsed} />}

      {!loading && (
        <>
          <ErrorMessage error={error} onRetry={handleRetry} onDismiss={kyc.clearError} />

          {/* Paso 2 — Datos personales */}
          {step === 2 && (
            <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (formValid) kyc.submitData({
              nombre: form.nombre.trim(), cedula: form.cedula.trim(),
              correo: form.correo.trim(), ciudad: form.ciudad.trim() }) }}>
              {fields.map(f => (
                <div key={f.key}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">{f.label}</label>
                  <input className={inputCls} type={f.type ?? 'text'} value={form[f.key]}
                    onChange={e => setForm({ ...form, [f.key]: e.target.value })} />
                </div>
              ))}
              <button type="submit" disabled={!formValid} className={primaryBtn}>Continuar</button>
            </form>
          )}

          {/* Paso 3 — Consentimiento */}
          {step === 3 && (
            <div className="space-y-5">
              {consent?.version && (
                <p className="text-xs text-gray-400">Versión del texto: {consent.version}</p>
              )}
              <div className="border border-gray-200 rounded-2xl p-4 sm:p-6 max-h-80 overflow-y-auto
                text-sm text-gray-700 whitespace-pre-wrap">
                {consent?.text || 'No se pudo cargar el texto del consentimiento.'}
              </div>
              <label className="flex items-start gap-3 min-h-[44px] cursor-pointer">
                <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)}
                  className="mt-1 w-5 h-5 accent-emerald-600" />
                <span className="text-sm text-gray-700">
                  He leído y acepto el tratamiento de mis datos personales y biométricos.
                </span>
              </label>
              <TypedSignature value={signature} onChange={setSignature} />
              <button className={primaryBtn} disabled={!consent?.text || !accepted || !signature.trim()}
                onClick={() => kyc.submitConsent(signature.trim())}>
                Firmar y continuar
              </button>
            </div>
          )}

          {/* Paso 4 — Foto cédula */}
          {step === 4 && (
            <div className="space-y-5">
              <UploadCard title="Foto de tu cédula colombiana"
                hint="Imagen clara, sin reflejos ni bordes cortados"
                file={docFile} onSelect={setDocFile} />
              <button className={primaryBtn} disabled={!docFile}
                onClick={() => docFile && kyc.submitDocument(docFile)}>
                Subir cédula
              </button>
            </div>
          )}

          {/* Paso 5 — Selfie */}
          {step === 5 && (
            <div className="space-y-5">
              <UploadCard title="Tu selfie" hint="Mira de frente a la cámara con buena iluminación"
                file={selfieFile} onSelect={setSelfieFile} capture="user" />
              <button className={primaryBtn} disabled={!docFile || !selfieFile}
                onClick={() => docFile && selfieFile && kyc.submitSelfie(docFile, selfieFile)}>
                🪪 Generar mi SSI Passport
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
