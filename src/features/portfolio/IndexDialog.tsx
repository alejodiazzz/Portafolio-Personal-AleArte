import { useEffect, useRef, useState, type RefObject } from 'react'
import { imageSrcSet, imageUrl, isPanoramic } from '../../lib/cloudinary'
import { priceLabel } from '../../lib/price'
import type { Category } from '../../types'
import type { ShowcaseArtwork } from './api'

/** Cuadrícula de miniaturas para saltar a cualquier obra. Escape cierra; el foco vuelve al botón. */
export function IndexDialog({ works, categories, initialCategory, triggerRef, onClose, onPick }: {
  works: ShowcaseArtwork[]
  categories: Category[]
  initialCategory: Category | null
  triggerRef: RefObject<HTMLButtonElement | null>
  onClose: () => void
  onPick: (w: ShowcaseArtwork, category: Category | null) => void
}) {
  const closeRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const [cat, setCat] = useState<Category | null>(initialCategory)
  const shown = cat ? works.filter((w) => w.category_id === cat.id) : works
  useEffect(() => {
    const opener = triggerRef.current
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
      if (event.key !== 'Tab') return

      const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
      if (!buttons?.length) return
      const first = buttons[0]
      const last = buttons[buttons.length - 1]
      const active = document.activeElement
      const edge = event.shiftKey ? first : last
      if (!dialogRef.current?.contains(active) || active === edge) {
        event.preventDefault()
        const target = event.shiftKey ? last : first
        target.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus()
    }
  }, [onClose, triggerRef])

  return (
    <div ref={dialogRef} className="sc-index" role="dialog" aria-modal="true" aria-label="Índice de obras">
      <div className="sc-index-head">
        <h2>Obras</h2>
        <button ref={closeRef} type="button" className="sc-ghost" onClick={onClose}>Cerrar <span aria-hidden="true">✕</span></button>
      </div>
      {categories.length > 1 && (
        <div className="sc-index-cats" role="group" aria-label="Filtrar por categoría">
          <button type="button" aria-pressed={!cat} onClick={() => setCat(null)}>Todas</button>
          {categories.map((c) => (
            <button key={c.id} type="button" aria-pressed={cat?.id === c.id} onClick={() => setCat(c)}>{c.name}</button>
          ))}
        </div>
      )}
      <ul className="sc-grid">
        {shown.map((w) => {
          const cover = w.cover
          const panoramic = isPanoramic(cover)
          return (
            <li key={w.id} className={panoramic ? 'sc-grid-panoramic' : undefined}>
              <button type="button" onClick={() => onPick(w, cat)}>
                {cover ? (
                  <img
                    src={imageUrl(cover.storage_path, 400)}
                    srcSet={imageSrcSet(cover.storage_path, cover.width)}
                    sizes={panoramic ? '(min-width: 420px) 380px, 92vw' : '(min-width: 420px) 200px, 92vw'}
                    alt=""
                    loading="lazy"
                  />
                ) : <span className="sc-noimg">Sin imagen</span>}
                <span className="sc-grid-title">{w.title}</span>
                <small>{w.availability_status === 'commission' ? 'Por encargo' : priceLabel(w)}</small>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
