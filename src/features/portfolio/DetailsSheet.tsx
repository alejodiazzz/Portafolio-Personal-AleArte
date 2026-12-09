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

  // Deslizar hacia abajo cierra la hoja: sigue al dedo y solo actúa si el contenido está arriba del todo
  // (para no pelear con el scroll).
  const sheetRef = useRef<HTMLDivElement>(null)
  const start = useRef<{ x: number; y: number } | null>(null)
  const drag = useRef(0)
  const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  const onTouchStart = (e: TouchEvent<HTMLDivElement>) => {
    drag.current = 0
    start.current = e.currentTarget.scrollTop <= 0 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
  }
  const onTouchMove = (e: TouchEvent<HTMLDivElement>) => {
    const s0 = start.current
    const el = sheetRef.current
    if (!s0 || !el || reduceMotion()) return
    const dx = e.touches[0].clientX - s0.x
    const dy = e.touches[0].clientY - s0.y
    if (dy <= 0 || Math.abs(dy) < Math.abs(dx) * 1.5) return
    drag.current = dy
    el.style.animation = 'none' // la animación de entrada mantiene su transform y taparía el arrastre
    el.style.transition = 'none'
    el.style.transform = `translateY(${dy}px)`
  }
  const onTouchEnd = (e: TouchEvent<HTMLDivElement>) => {
    const s0 = start.current
    start.current = null
    const el = sheetRef.current
    if (!s0 || e.currentTarget.scrollTop > 0) return
    const dx = e.changedTouches[0].clientX - s0.x
    const dy = e.changedTouches[0].clientY - s0.y
    if (dy > 70 && Math.abs(dy) > Math.abs(dx) * 1.5) {
      onClose()
    } else if (el && drag.current > 0) {
      el.style.transition = 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
      el.style.transform = ''
    }
    drag.current = 0
  }

  return (
    <div className="sc-sheet-backdrop" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={sheetRef} className="sc-sheet" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} onTouchCancel={onTouchEnd} role="dialog" aria-modal="true" aria-label={`Detalles de ${title}`}>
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
