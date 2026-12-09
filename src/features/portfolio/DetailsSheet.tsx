import { useEffect, useRef, type ReactNode, type TouchEvent } from 'react'

/** Hoja inferior con la ficha completa de la obra (la vista móvil solo muestra lo esencial). */
export function DetailsSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    closeRef.current?.focus()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [onClose])

  // Deslizar hacia abajo cierra la hoja (solo si el contenido está arriba del todo, para no pelear con el scroll).
  const start = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    start.current = e.currentTarget.scrollTop <= 0 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
  }
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const s0 = start.current
    start.current = null
    if (!s0 || e.currentTarget.scrollTop > 0) return
    const dx = e.changedTouches[0].clientX - s0.x
    const dy = e.changedTouches[0].clientY - s0.y
    if (dy > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) onClose()
  }

  return (
    <div className="sc-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sc-sheet" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} role="dialog" aria-modal="true" aria-label={`Detalles de ${title}`}>
        <div className="sc-sheet-grip" aria-hidden="true" />
        <div className="sc-sheet-head">
          <h2>{title}</h2>
          <button ref={closeRef} type="button" className="sc-ghost" onClick={onClose}>Cerrar <span aria-hidden="true">✕</span></button>
        </div>
        {children}
      </div>
    </div>
  )
}
