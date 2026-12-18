import '@fontsource-variable/fraunces/opsz.css'
import '@fontsource-variable/fraunces/opsz-italic.css'
import '@fontsource-variable/manrope/index.css'
import './showcase.css'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { buildWhatsAppLink, instagramUrl } from '../../config/contact'
import { env } from '../../config/env'
import { cutoutSize, imageSrcSet, imageUrl, isPanoramic } from '../../lib/cloudinary'
import { backgroundOf, isLightColor, readableBackground, safeColor } from '../../lib/color'
import { priceLabel } from '../../lib/price'
import { useAsync } from '../../lib/useAsync'
import type { Auction, Category } from '../../types'
import { portfolioApi, type ShowcaseArtwork } from './api'
import { auctionView, formatCountdown, money, useLiveAuction, useNow } from './auction'
import { BidDialog } from './BidDialog'
import { BrandIcon } from './BrandIcon'
import { DetailsSheet } from './DetailsSheet'
import { IndexDialog } from './IndexDialog'
import { LocationDialog } from './LocationDialog'
import { ZoomViewer } from './ZoomViewer'

const STATUS: Record<ShowcaseArtwork['availability_status'], string> = {
  available: 'Disponible',
  sold: 'Vendida',
  commission: 'Por encargo',
}
const CTA: Record<ShowcaseArtwork['availability_status'], string> = {
  available: 'Lo quiero',
  sold: 'Encarga una similar',
  commission: 'Cotiza la tuya',
}
const isLongText = (t: string) => t.length > 150 || t.split('\n').length > 3

const svgProps = { width: 16, height: 16, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: false } as const
const IconGrid = () => <svg {...svgProps}><rect x="4" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.2" /></svg>
const IconMap = () => <svg {...svgProps}><path d="M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4zM9 4v13M15 6.5v13" /></svg>
const IconPin = () => <svg {...svgProps}><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>

const num = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 })
const pad = (n: number) => String(n).padStart(2, '0')
const LEAVE_MS = 700
const PIECE_SIZES = '(max-width: 820px) 92vw, 40vw'
const PANORAMA_SIZES = '(min-width: 1050px) 55vw, ' + PIECE_SIZES

function sizeLabel(a: ShowcaseArtwork): string | null {
  if (a.height == null || a.width == null) return null
  return `${num.format(a.height)} × ${num.format(a.width)}${a.measurement_unit ? ` ${a.measurement_unit}` : ''}`
}

export function ShowcasePage() {
  const state = useAsync(() => Promise.all([portfolioApi.listShowcase(), portfolioApi.listCategories()]), [])
  if (state.status === 'loading') return <Frame color={null}><p className="sc-message">Cargando obras…</p></Frame>
  if (state.status === 'error') return <Frame color={null}><p className="sc-message" role="alert">{state.message}</p></Frame>
  const [works, categories] = state.data
  if (!works.length) return <Frame color={null}><p className="sc-message">Pronto habrá obras aquí.</p></Frame>
  return <Showcase works={works} categories={categories} />
}

/** Contenedor de pantalla completa: color de fondo de la obra y contraste del texto. */
function Frame({ color, children }: { color: string | null; children: React.ReactNode }) {
  const bg = readableBackground(safeColor(color))
  useEffect(() => {
    document.body.style.backgroundColor = bg // evita el blanco al hacer "rebote" en móvil
    // La barra del navegador móvil toma el color de la obra.
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta) }
    meta.content = bg
    return () => { document.body.style.backgroundColor = '' }
  }, [bg])
  return (
    <div data-testid="showcase" className={`sc${isLightColor(bg) ? ' is-light' : ''}`} style={{ '--bg': bg } as CSSProperties}>
      {children}
    </div>
  )
}

function Showcase({ works, categories }: { works: ShowcaseArtwork[]; categories: Category[] }) {
  const { slug } = useParams()
  const [search] = useSearchParams()
  const navigate = useNavigate()
  const [indexOpen, setIndexOpen] = useState(false)
  const indexTrigger = useRef<HTMLButtonElement>(null)
  const closeIndex = useCallback(() => setIndexOpen(false), [])
  const [bidOpen, setBidOpen] = useState(false)
  const [zoomOpen, setZoomOpen] = useState(false)
  const [infoOpen, setInfoOpen] = useState(false)
  const [locationOpen, setLocationOpen] = useState(false)
  const anyDialog = indexOpen || bidOpen || zoomOpen || infoOpen || locationOpen

  const usedCategories = useMemo(() => categories.filter((c) => works.some((w) => w.category_id === c.id)), [categories, works])
  const activeCat = usedCategories.find((c) => c.slug === search.get('categoria')) ?? null
  const inCat = activeCat ? works.filter((w) => w.category_id === activeCat.id) : works
  // Un enlace a una obra de otra categoría ignora el filtro en lugar de fallar.
  const list = slug && !inCat.some((w) => w.slug === slug) ? works : inCat
  const index = slug ? list.findIndex((w) => w.slug === slug) : 0
  const current = index >= 0 ? list[index] : null

  const go = (target: ShowcaseArtwork, cat: Category | null = activeCat) =>
    navigate(`/obra/${target.slug}${cat ? `?categoria=${cat.slug}` : ''}`, { replace: true })
  const [dir, setDir] = useState<1 | -1>(1)
  const step = (d: 1 | -1) => {
    setDir(d)
    go(list[(index + d + list.length) % list.length])
  }

  // Pista de "desliza" (solo móvil): se oculta al primer cambio de obra o a los 7 s.
  const [hint, setHint] = useState(() => {
    try { return localStorage.getItem(HINT_KEY) !== '1' } catch { return true }
  })
  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => setHint(false), 7000)
    return () => clearTimeout(t)
  }, [hint])
  const navigateBy = (d: 1 | -1) => {
    if (hint) {
      setHint(false)
      try { localStorage.setItem(HINT_KEY, '1') } catch { /* sin almacenamiento: la pista reaparece */ }
    }
    step(d)
  }

  // Deslizar funciona en toda la pantalla, salvo sobre controles y diálogos.
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.target as HTMLElement
    touch.current = anyDialog || t.closest('button, a, input, nav, [role="dialog"]') ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touch.current
    touch.current = null
    if (!start) return
    const dx = e.changedTouches[0].clientX - start.x
    const dy = e.changedTouches[0].clientY - start.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) navigateBy(dx < 0 ? 1 : -1)
    // Deslizar hacia arriba despliega la ficha de la obra (solo en la vista móvil de una pantalla).
    else if (dy < -60 && Math.abs(dy) > Math.abs(dx) * 1.5 && (window.matchMedia?.(MOBILE_QUERY).matches ?? true)) setInfoOpen(true)
  }

  // Teclado (desactivado con un diálogo abierto: las flechas también mueven el cursor en los campos).
  useEffect(() => {
    if (anyDialog || !current) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1)
      else if (e.key === 'ArrowLeft') step(-1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Rueda del mouse en escritorio (una obra por gesto).
  const wheelLock = useRef(0)
  useEffect(() => {
    if (anyDialog || !current) return
    const onWheel = (e: WheelEvent) => {
      if (!window.matchMedia?.('(min-width: 821px)').matches) return
      if (Date.now() < wheelLock.current || Math.abs(e.deltaY) < 30) return
      wheelLock.current = Date.now() + 900
      step(e.deltaY > 0 ? 1 : -1)
    }
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => window.removeEventListener('wheel', onWheel)
  })

  useEffect(() => {
    document.title = slug && current ? `${current.title} · Ale Arte` : 'Ale Arte · Retratos, pinturas y murales'
  }, [current, slug])

  // Precarga las obras vecinas (ambos sentidos) con el mismo srcset/sizes que <Piece>,
  // para que el navegador descargue exactamente la variante que va a mostrar.
  const next = list.length > 1 && index >= 0 ? list[(index + 1) % list.length] : null
  const prevWork = list.length > 2 && index >= 0 ? list[(index - 1 + list.length) % list.length] : null
  useEffect(() => {
    for (const w of [next, prevWork]) {
      if (!w?.cover) continue
      const img = new Image()
      img.sizes = isPanoramic(w.cover) ? PANORAMA_SIZES : PIECE_SIZES
      const opts = { cutout: w.cover.is_cutout }
      img.srcset = imageSrcSet(w.cover.storage_path, w.cover.width, opts)
      img.src = imageUrl(w.cover.storage_path, 1600, opts)
      // Decodificar de antemano: en el celular, decodificar al llegar es lo que dejaba el marco vacío.
      img.decode?.().catch(() => {})
    }
  }, [next, prevWork])

  const [auction, setAuction] = useLiveAuction(current?.auction ?? null)

  if (!current)
    return (
      <Frame color={null}>
        <div className="sc-message">
          <p>Esta obra no está disponible.</p>
          <Link className="sc-cta" to="/">Ver todas las obras</Link>
        </div>
      </Frame>
    )

  const url = `${env.siteUrl}/obra/${current.slug}`
  const size = sizeLabel(current)
  const category = categories.find((c) => c.id === current.category_id)
  const price = priceLabel(current)

  return (
    <Frame color={backgroundOf(current.cover)}>
      <div className={`sc-stage${isPanoramic(current.cover) ? ' sc-stage-panoramic' : ''}`} inert={indexOpen} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        <a className="sc-skip" href="#contenido">Saltar al contenido</a>
        <header className="sc-header">
          <Link to="/" className="sc-brand" aria-label="Alejandro Díaz · Ale Arte"><span className="sc-signature" aria-hidden="true" /></Link>
          <nav className="sc-pills" aria-label="Categorías">
            <button type="button" aria-pressed={!activeCat} onClick={() => go(works[0], null)}>Todas</button>
            {usedCategories.map((c) => (
              <button key={c.id} type="button" aria-pressed={activeCat?.id === c.id}
                onClick={() => go(works.find((w) => w.category_id === c.id)!, c)}>
                {c.name}
              </button>
            ))}
          </nav>
          <Link className="sc-ghost sc-commissions-link" to="/encargos">Encargos</Link>
          <button ref={indexTrigger} type="button" className="sc-ghost" aria-haspopup="dialog" onClick={() => setIndexOpen(true)}>
            <IconGrid /> Obras
          </button>
          <button type="button" className="sc-ghost" aria-label="Ver mapa de murales" onClick={() => navigate('/mapa')}>
            <IconMap /> Mapa
          </button>
        </header>

        <main id="contenido" className="sc-main" tabIndex={-1}>
        <p className="sc-sr" role="status">{`Obra ${index + 1} de ${list.length}: ${current.title}`}</p>
        <section className="sc-info">
          <div className="sc-nav">
            <button type="button" className="sc-arrow" aria-label="Obra anterior" onClick={() => step(-1)}>←</button>
            <button type="button" className="sc-arrow" aria-label="Obra siguiente" onClick={() => step(1)}>→</button>
            <span className="sc-count">{pad(index + 1)} / {pad(list.length)}</span>
          </div>
          <h1 className="sc-title">{current.title}</h1>
          <SubLine work={current} auction={auction} />
          {current.technique && <p className="sc-tech">{current.technique}</p>}
          {current.description && <p className="sc-desc">{current.description}</p>}
          {current.description && isLongText(current.description) && (
            <button type="button" className="sc-readmore" aria-haspopup="dialog" onClick={() => setInfoOpen(true)}>
              Leer más
            </button>
          )}
          <div className="sc-actions">
            {auction ? (
              <AuctionCta auction={auction} onBid={() => setBidOpen(true)} whatsapp={buildWhatsAppLink({ artworkTitle: current.title, artworkUrl: url })} />
            ) : (
              <a className="sc-cta" href={buildWhatsAppLink({ artworkTitle: current.title, artworkUrl: url, status: current.availability_status })} target="_blank" rel="noopener noreferrer">
                {current.availability_status === 'commission' ? (
                  <><span className="sc-quote-label">{CTA.commission}</span><span className="sc-quote-short">Cotizar</span></>
                ) : CTA[current.availability_status]} <span aria-hidden="true">→</span>
              </a>
            )}
            {/* Solo visible en móvil: abre la ficha completa. */}
            <button type="button" className="sc-more" aria-haspopup="dialog" onClick={() => setInfoOpen(true)}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
                <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 11v6M12 7.2v.1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Información
            </button>
          </div>
          {current.instagram_url && (
            <a className="sc-ig" href={current.instagram_url} target="_blank" rel="noopener noreferrer">
              <BrandIcon name="instagram" size={16} /> Ver en Instagram
            </a>
          )}
          {current.latitude != null && current.longitude != null && (
            <button
              type="button"
              className="sc-location-btn"
              onClick={() => setLocationOpen(true)}
              aria-haspopup="dialog"
            >
              <IconPin /> Ver ubicación en el mapa
            </button>
          )}
        </section>

        <Artwork current={current} dir={dir} index={index} total={list.length} hint={hint} onSwipe={navigateBy} onZoom={() => setZoomOpen(true)} />

        <aside className="sc-side">
          {auction ? <AuctionSide auction={auction} /> : <>
          {current.availability_status === 'available' && current.price != null
            ? <p className="sc-price">{price.replace(/ COP$/, '')}<small> COP</small></p>
            // Sin cifra: texto discreto, no el mismo "Cotiza la tuya" del botón a tamaño de precio.
            : <p className="sc-price is-text">{current.availability_status === 'commission' ? 'Precio a convenir' : price}</p>}
          <p className={`sc-status is-${current.availability_status}`}><i aria-hidden="true" />{STATUS[current.availability_status]}</p>
          </>}
          <dl className="sc-specs">
            {size && <div><dt>Medidas</dt><dd>{size}</dd></div>}
            {category && <div><dt>Categoría</dt><dd>{category.name}</dd></div>}
          </dl>
        </aside>
        </main>

        <footer className="sc-footer">
          <div className="sc-social">
            <a href={instagramUrl} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><BrandIcon name="instagram" /></a>
            {env.tiktokUrl && <a href={env.tiktokUrl} target="_blank" rel="noopener noreferrer" aria-label="TikTok"><BrandIcon name="tiktok" /></a>}
            <a href={buildWhatsAppLink()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><BrandIcon name="whatsapp" /></a>
            <ShareArtwork key={current.id} url={url} title={current.title} />
          </div>
          <p className="sc-motto">Arte hecho a mano,<br />pensado para quedarse.</p>
          {next && (
            <button type="button" className="sc-next" onClick={() => step(1)} aria-label={`Siguiente: ${next.title}`}>
              <span aria-hidden="true">Siguiente</span>
              {next.cover && <img src={imageUrl(next.cover.storage_path, 400)} alt="" width={56} height={56} />}
            </button>
          )}
        </footer>
      </div>

      {infoOpen && (
        <DetailsSheet title={current.title} onClose={() => setInfoOpen(false)}>
          {current.technique && <p className="sc-tech">{current.technique}</p>}
          <div className="sc-sheet-price">
            {auction ? <AuctionSide auction={auction} /> : <>
              <p className="sc-price">{current.availability_status === 'commission' ? 'Precio a convenir' : price}</p>
              <p className={`sc-status is-${current.availability_status}`}><i aria-hidden="true" />{STATUS[current.availability_status]}</p>
            </>}
          </div>
          {current.description && <p className="sc-desc">{current.description}</p>}
          <dl className="sc-specs">
            {size && <div><dt>Medidas</dt><dd>{size}</dd></div>}
            {category && <div><dt>Categoría</dt><dd>{category.name}</dd></div>}
          </dl>
          {current.instagram_url && (
            <a className="sc-ig" href={current.instagram_url} target="_blank" rel="noopener noreferrer">
              <BrandIcon name="instagram" size={16} /> Ver en Instagram
            </a>
          )}
          {current.latitude != null && current.longitude != null && (
            <button
              type="button"
              className="sc-location-btn"
              onClick={() => setLocationOpen(true)}
              aria-haspopup="dialog"
            >
              <IconPin /> Ver ubicación en el mapa
            </button>
          )}
        </DetailsSheet>
      )}

      {zoomOpen && current.cover && (
        <ZoomViewer
          image={current.cover}
          color={backgroundOf(current.cover)}
          title={current.title}
          alt={current.cover.image_alt ?? `${current.title}${current.technique ? `, ${current.technique}` : ''}`}
          onClose={() => setZoomOpen(false)}
        />
      )}

      {bidOpen && auction && (
        <BidDialog
          artworkId={current.id}
          title={current.title}
          minNext={auctionView(auction, 0).minNext}
          onClose={() => setBidOpen(false)}
          onPlaced={(r) => setAuction({ ...auction, current_amount: r.currentAmount, bid_count: r.bidCount, ends_at: r.endsAt })}
        />
      )}

      {indexOpen && (
        <IndexDialog
          works={works}
          categories={usedCategories}
          initialCategory={activeCat}
          triggerRef={indexTrigger}
          onClose={closeIndex}
          onPick={(w, cat) => {
            setIndexOpen(false)
            setDir(1)
            go(w, cat)
          }}
        />
      )}

      {locationOpen && current.latitude != null && current.longitude != null && (
        <LocationDialog
          title={current.title}
          locationName={current.location_name}
          latitude={current.latitude}
          longitude={current.longitude}
          onClose={() => setLocationOpen(false)}
        />
      )}
    </Frame>
  )
}

/** Línea breve bajo el título (vista móvil): técnica y precio, o el estado de la subasta. */
function ShareArtwork({ url, title }: { url: string; title: string }) {
  const [result, setResult] = useState<'copied' | 'manual' | null>(null)

  async function share() {
    setResult(null)
    try {
      if (navigator.share) {
        await navigator.share({ title, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setResult('copied')
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setResult('manual')
    }
  }

  return (
    <div className="sc-share">
      <button className="sc-share-button" type="button" onClick={share} aria-label="Compartir obra" title="Compartir obra">
        <svg {...svgProps} width={22} height={22}>
          <path d="M12 15V3m-4 4 4-4 4 4M7 11H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-2" />
        </svg>
      </button>
      <p role="status" className={result === 'copied' ? 'sc-share-result' : 'sc-sr'}>
        {result === 'copied' && 'Enlace copiado'}
        {result === 'manual' && 'Selecciona el enlace para copiarlo.'}
      </p>
      {result === 'manual' && (
        <input className="sc-share-result" aria-label="Enlace de la obra" value={url} readOnly onFocus={(event) => event.currentTarget.select()} />
      )}
    </div>
  )
}

function SubLine({ work, auction }: { work: ShowcaseArtwork; auction: Auction | null }) {
  if (auction) return <AuctionLine auction={auction} />
  const price = work.availability_status === 'available' && work.price != null ? priceLabel(work) : STATUS[work.availability_status]
  return <p className="sc-sub">{[work.technique, price].filter(Boolean).join(' · ')}</p>
}
function AuctionLine({ auction }: { auction: Auction }) {
  const v = auctionView(auction, useNow())
  return (
    <p className="sc-sub" aria-live="off">
      {v.open ? `Subasta · ${money(v.amount)} · cierra en ${formatCountdown(v.msLeft)}` : `Subasta cerrada · ${money(v.amount)}`}
    </p>
  )
}

const offers = (n: number) => `${n} ${n === 1 ? 'oferta' : 'ofertas'}`
const closedAt = new Intl.DateTimeFormat('es-CO', { day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })

/** Monto, estado y cuenta regresiva de la subasta (se actualiza cada segundo). */
function AuctionSide({ auction }: { auction: Auction }) {
  const v = auctionView(auction, useNow())
  const caption = v.hasBids
    ? `${v.open ? 'Oferta actual' : 'Oferta final'} · ${offers(auction.bid_count)}`
    : v.open ? 'Precio base · aún sin ofertas' : 'Sin ofertas'
  return (
    <>
      <p className="sc-price">{money(v.amount)}<small> COP</small></p>
      <p className="sc-bidinfo">{caption}</p>
      <p className={`sc-status ${v.open ? 'is-auction' : 'is-sold'}`}><i aria-hidden="true" />{v.open ? 'En subasta' : 'Subasta cerrada'}</p>
      <p className="sc-countdown" aria-live="off">
        {v.open ? `Cierra en ${formatCountdown(v.msLeft)}` : `Cerró el ${closedAt.format(new Date(auction.ends_at))}`}
      </p>
    </>
  )
}

function AuctionCta({ auction, onBid, whatsapp }: { auction: Auction; onBid: () => void; whatsapp: string }) {
  const open = auctionView(auction, useNow()).open
  return open ? (
    <button type="button" className="sc-cta" aria-haspopup="dialog" onClick={onBid}>Ofertar <span aria-hidden="true">→</span></button>
  ) : (
    <a className="sc-cta" href={whatsapp} target="_blank" rel="noopener noreferrer">Me interesa <span aria-hidden="true">→</span></a>
  )
}

/** La obra "colgada": entra en arco y la anterior sale; deslizar en móvil. */
function Artwork({ current, dir, index, total, hint, onSwipe, onZoom }: { current: ShowcaseArtwork; dir: 1 | -1; index: number; total: number; hint: boolean; onSwipe: (d: 1 | -1) => void; onZoom: () => void }) {
  // La obra que sale se calcula durante el render (no en un efecto): así, en el mismo render en que entra
  // la nueva, la anterior sigue montada y React conserva su elemento en vez de desmontarlo y recrearlo.
  const [shown, setShown] = useState<{ id: string; work: ShowcaseArtwork; leaving: { work: ShowcaseArtwork; dir: 1 | -1 } | null }>(
    { id: current.id, work: current, leaving: null },
  )
  if (shown.id !== current.id) setShown({ id: current.id, work: current, leaving: { work: shown.work, dir } })
  const leaving = shown.id === current.id ? shown.leaving : { work: shown.work, dir }
  useEffect(() => {
    if (!shown.leaving) return
    const t = setTimeout(() => setShown((s) => ({ ...s, leaving: null })), LEAVE_MS)
    return () => clearTimeout(t)
  }, [shown.leaving])

  const go = onSwipe
  return (
    <div className="sc-art">
      {/* Misma key que tenía al estar en pantalla: React reutiliza el elemento y su imagen ya decodificada.
          Si se recreara, el celular tendría que volver a decodificarla y la obra que sale desaparecería de golpe. */}
      {leaving && leaving.work.id !== current.id && (
        <Piece key={leaving.work.id} work={leaving.work} className={`is-out${leaving.dir < 0 ? ' is-back' : ''}`} />
      )}
      <Piece key={current.id} work={current} className={`is-in${dir < 0 ? ' is-back' : ''}`} priority onZoom={onZoom} />
      {current.cover && (
        // Botón explícito: en el celular, tocar la obra no la abre (se confundiría con deslizar).
        <button type="button" className="sc-zoom-btn" aria-haspopup="dialog" onClick={onZoom}>
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
            <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Ampliar
        </button>
      )}
      {/* Solo móvil: posición y botones explícitos, para que se entienda que hay más obras. */}
      <div className="sc-pager">
        <button type="button" className="sc-chev" aria-label="Ir a la obra anterior" onClick={() => go(-1)}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m15 5-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="sc-mcount" aria-hidden="true">{pad(index + 1)} / {pad(total)}</span>
        <button type="button" className="sc-chev" aria-label="Ir a la siguiente obra" onClick={() => go(1)}>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="m9 5 7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>
      {hint && <p className="sc-hint" aria-hidden="true">Desliza: ↔ obras · ↑ información</p>}
    </div>
  )
}

const HINT_KEY = 'sc-swipe-hint'
const MOBILE_QUERY = '(max-width: 820px)'
const FINE_POINTER = '(hover: hover) and (pointer: fine)'

function Piece({ work, className, priority = false, onZoom }: { work: ShowcaseArtwork; className: string; priority?: boolean; onZoom?: () => void }) {
  const img = work.cover
  const cutout = { cutout: !!img?.is_cutout }
  const size = img?.is_cutout && img.width && img.height ? cutoutSize(img.width, img.height) : img
  // La entrada se pausa hasta que la imagen carga: si no, se anima un marco vacío.
  const [loaded, setLoaded] = useState(!img || className.includes('is-out'))
  const markLoaded = () => setLoaded(true)
  // "Cargada" = descargada y decodificada (lista para pintarse). Tope de 1,5 s para no quedarse esperando.
  const whenReady = (el: HTMLImageElement) => {
    if (loaded) return
    if (!el.decode) return markLoaded()
    const t = setTimeout(markLoaded, 1500)
    el.decode().catch(() => {}).finally(() => { clearTimeout(t); markLoaded() })
  }
  return (
    // Solo la que entra espera la carga; la que sale se anima siempre.
    <div className={`sc-piece ${className}${loaded || className.includes('is-out') ? '' : ' is-loading'}`} aria-hidden={className.includes('is-out') || undefined}>
      {/* En escritorio, clic en la obra también abre el visor. */}
      <figure onClick={() => onZoom && img && window.matchMedia?.(FINE_POINTER).matches && onZoom()}>
        {img ? (
          <img
            ref={(el) => { if (el?.complete && el.naturalWidth > 0) whenReady(el) }}
            onLoad={(e) => whenReady(e.currentTarget)}
            onError={markLoaded}
            className={img.is_cutout ? 'is-cutout' : undefined}
            src={imageUrl(img.storage_path, 1600, cutout)}
            srcSet={imageSrcSet(img.storage_path, img.width, cutout)}
            sizes={isPanoramic(img) ? PANORAMA_SIZES : PIECE_SIZES}
            alt={img.image_alt ?? `${work.title}${work.technique ? `, ${work.technique}` : ''}`}
            width={size?.width ?? undefined}
            height={size?.height ?? undefined}
            decoding="async"
            fetchPriority={priority ? 'high' : 'auto'}
          />
        ) : (
          <div className="sc-noimg" role="img" aria-label="Sin imagen">Sin imagen</div>
        )}
      </figure>
      <div className="sc-floor" aria-hidden="true" />
    </div>
  )
}
