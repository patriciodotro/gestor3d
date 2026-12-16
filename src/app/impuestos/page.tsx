// Ingresos Brutos por Convenio Multilateral (CM03 mensual y CM05 anual).
// La herramienta vive en /impuestos/convenio.html y guarda sus datos en Supabase via /api/cm.
// La version en la URL obliga al navegador a bajar la herramienta nueva en cada despliegue.
const VERSION = (process.env.VERCEL_GIT_COMMIT_SHA || "dev").slice(0, 8)

export default function Impuestos() {
  return (
    <iframe
      src={`/impuestos/convenio.html?v=${VERSION}`}
      title="Convenio Multilateral"
      style={{ width: '100%', height: 'calc(100vh - 76px)', border: 'none', display: 'block', background: 'var(--color-bg)' }}
    />
  )
}
