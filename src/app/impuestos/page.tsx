// Ingresos Brutos por Convenio Multilateral (CM03 mensual y CM05 anual).
// La herramienta vive en /impuestos/convenio.html y guarda sus datos en Supabase via /api/cm.
export default function Impuestos() {
  return (
    <iframe
      src="/impuestos/convenio.html"
      title="Convenio Multilateral"
      style={{ width: '100%', height: 'calc(100vh - 76px)', border: 'none', display: 'block', background: 'var(--color-bg)' }}
    />
  )
}
