import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import artistPortrait from '../../assets/alejandro-diaz-mural-chita.webp'
import { buildWhatsAppLink } from '../../config/contact'
import { imageSrcSet, imageUrl } from '../../lib/cloudinary'
import { useAsync } from '../../lib/useAsync'
import { portfolioApi, type ShowcaseArtwork } from './api'
import { BrandIcon } from './BrandIcon'
import './commissions.css'

const featuredSlug = 'la-alegria-de-crecer'
const acrylicQuote = 'Hola, Alejandro. Quiero cotizar un retrato personalizado en acrílico sobre lienzo.'
const acrylicRates = [
  ['13 × 18', 45000, 'Lienzo en block'],
  ['12,7 × 17,8', 60000],
  ['25,5 × 20,5', 90000],
  ['30,5 × 23', 110000],
  ['35 × 28', 125000],
  ['40 × 30', 140000],
  ['50 × 40', 230000],
  ['60 × 40', 250000],
  ['70 × 50', 300000],
  ['100 × 80', 400000],
] as const
const pesos = new Intl.NumberFormat('es-CO')

const services = [
  {
    title: 'Retratos en acrílico', action: 'Cotizar en acrílico', category: 'pinturas-acrilicas', example: 'el-valor-de-estar-juntos-2',
    description: 'Retratos a color sobre lienzo a partir de una fotografía personal o familiar.',
    message: acrylicQuote,
  },
  {
    title: 'Retratos de mascotas', action: 'Cotizar mi mascota', category: 'retratos-de-mascotas', example: 'nobleza-de-mirada',
    description: 'Una pintura que recoge los rasgos y la expresión de tu compañero de vida.',
    message: 'Hola, Alejandro. Quiero cotizar un retrato de mi mascota.',
  },
  {
    title: 'Retratos a lápiz', action: 'Cotizar a lápiz', category: 'retratos-a-lapiz',
    description: 'Retratos en grafito que capturan gestos, luces y detalles de la fotografía.',
    message: 'Hola, Alejandro. Quiero cotizar un retrato a lápiz.',
  },
  {
    title: 'Murales personalizados', action: 'Cotizar un mural', category: 'murales', example: 'leer-el-territorio-proteger-la-vida',
    description: 'Pintura mural para hogares, negocios e instituciones, pensada para cada espacio.',
    message: 'Hola, Alejandro. Quiero cotizar un mural para mi espacio.',
  },
]

const steps = [
  ['Cuéntame tu idea', 'Envíame la foto que quieres convertir en un retrato o, si es un mural, una foto del espacio y sus medidas aproximadas.'],
  ['Definimos el encargo', 'Hablamos de la técnica, el tamaño, el precio y la fecha de entrega antes de empezar.'],
  ['Creo tu obra', 'Pinto o dibujo tu pieza a mano a partir de lo que acordamos.'],
  ['Coordinamos la entrega', 'Acordamos la entrega de tu obra o los detalles de la intervención si es un mural.'],
]

function QuoteLink({ message = 'Hola, Alejandro. Me gustaría cotizar una obra personalizada.', secondary = false, children }: {
  message?: string
  secondary?: boolean
  children: React.ReactNode
}) {
  return (
    <a className={secondary ? 'ac-text-link ac-quote-secondary' : 'ac-quote'} href={buildWhatsAppLink({ message })} target="_blank" rel="noopener noreferrer">
      <BrandIcon name="whatsapp" /> {children}
    </a>
  )
}

function Example({ work, featured = false, loading }: { work?: ShowcaseArtwork; featured?: boolean; loading: boolean }) {
  const className = `ac-example${featured ? ' ac-example-featured' : ''}`
  const cover = work?.cover
  if (!work || !cover) {
    return (
      <figure className={`${className} ac-example-placeholder${loading ? ' is-loading' : ''}`} aria-hidden="true">
        <div className="ac-example-frame" />
        <figcaption />
      </figure>
    )
  }
  const options = { cutout: cover.is_cutout }
  return (
    <figure className={className}>
      <Link className="ac-example-frame" to={`/obra/${work.slug}`} aria-label={`Ver obra: ${work.title}`}>
        <img
          src={imageUrl(cover.storage_path, featured ? 800 : 400, options)}
          srcSet={imageSrcSet(cover.storage_path, cover.width, options)}
          sizes={featured ? '(max-width: 720px) 85vw, 38vw' : '(max-width: 540px) 85vw, (max-width: 960px) 42vw, 250px'}
          alt={cover.image_alt || work.title}
          loading={featured ? 'eager' : 'lazy'}
          width={cover.width ?? undefined}
          height={cover.height ?? undefined}
        />
      </Link>
      <figcaption>{work.title}</figcaption>
    </figure>
  )
}

export default function CommissionsPage() {
  const { hash } = useLocation()
  const catalog = useAsync(() => Promise.all([portfolioApi.listShowcase(), portfolioApi.listCategories()]), [])
  const [works, categories] = catalog.status === 'ok' ? catalog.data : [[], []]
  const acrylicCategory = categories.find((category) => category.slug === 'pinturas-acrilicas')
  const featured = works.find((work) => work.cover && work.slug === featuredSlug)
    ?? works.find((work) => work.cover && work.category_id === acrylicCategory?.id)
  const featuredDetail = works.find((work) => work.cover && work.slug === 'la-guardian-del-jardin' && work.id !== featured?.id)
  const loading = catalog.status === 'loading'
  const examples = services.map((service) => {
    const category = categories.find((item) => item.slug === service.category)
    return works.find((work) => work.cover && work.id !== featured?.id && work.slug === service.example)
      ?? works.find((work) => work.cover && work.id !== featured?.id && work.category_id === category?.id)
  })

  useEffect(() => {
    document.title = 'Encargos y servicios artísticos · Ale Arte'
  }, [])

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [hash])

  return (
    <div className="ac-page">
      <a className="sc-skip" href="#contenido">Saltar al contenido</a>
      <header className="ac-header ac-shell">
        <Link to="/" className="ac-brand" aria-label="Ale Arte, volver a la galería">
          <span className="sc-signature" aria-hidden="true" />
        </Link>
        <nav className="ac-header-nav" aria-label="Navegación de encargos">
          <Link to="#servicios" aria-current={hash === '#servicios' ? 'location' : undefined}>Servicios</Link>
          <Link to="#sobre-mi" aria-current={hash === '#sobre-mi' ? 'location' : undefined}>Sobre mí</Link>
          <Link className="ac-gallery-link" to="/" aria-label="Volver a la galería">
            <span aria-hidden="true">←</span> Galería
          </Link>
        </nav>
      </header>

      <main id="contenido" tabIndex={-1}>
        <div className="ac-hero-band">
          <div className="ac-hero ac-shell">
            <div className="ac-intro">
              <h1><span>Encarga</span>{' '}<span>una obra</span>{' '}<em>a medida</em></h1>
              <p>Retratos en acrílico y a lápiz, pinturas de mascotas y murales hechos a mano por Alejandro Díaz.</p>
              <div className="ac-intro-actions">
                <QuoteLink>Cotizar por WhatsApp</QuoteLink>
                <a className="ac-text-link" href="#proceso">Cómo funciona un encargo</a>
              </div>
            </div>
            <div className="ac-hero-composition">
              <Example work={featured} featured loading={loading} />
              <Example work={featuredDetail} loading={loading} />
              <Example work={examples[3]} loading={loading} />
            </div>
          </div>
        </div>

        <div className="ac-paper">
          <section className="ac-chapter" id="servicios" aria-labelledby="ac-services-title">
            <div className="ac-shell ac-section">
              <h2 id="ac-services-title">Servicios</h2>
              <div className="ac-services">
                {services.map((service, index) => (
                  <article key={service.category}>
                    <Example work={examples[index]} loading={loading} />
                    <div className="ac-service-copy">
                      <h3>{service.title}</h3>
                      <p>{service.description}</p>
                      <div className="ac-service-actions">
                        <QuoteLink message={service.message} secondary>{service.action}</QuoteLink>
                        {service.category === 'pinturas-acrilicas' && <a className="ac-text-link" href="#tarifas">Ver tamaños y tarifas</a>}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </section>

          <section className="ac-rates-band ac-chapter" id="tarifas" aria-labelledby="ac-rates-title">
            <div className="ac-shell ac-section ac-rates">
              <div className="ac-rates-summary">
                <h2 id="ac-rates-title">Tarifas de acrílico sobre lienzo</h2>
                <p>Tamaños personalizados desde 50 × 50 cm, con cotización individual.</p>
                <p><strong>Envío gratis en pedidos desde $125.000 COP.</strong></p>
              </div>
              <table aria-labelledby="ac-rates-title">
                <thead><tr><th scope="col">Tamaño (cm)</th><th scope="col">Tarifa (COP)</th></tr></thead>
                <tbody>
                  {acrylicRates.map(([size, amount, material]) => (
                    <tr key={size}>
                      <th scope="row">{size}{material && <small>{material}</small>}</th>
                      <td>${pesos.format(amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <QuoteLink message={acrylicQuote}>Cotizar un retrato en acrílico</QuoteLink>
            </div>
          </section>

          <section className="ac-chapter" id="proceso" aria-labelledby="ac-process-title">
            <div className="ac-shell ac-section ac-process">
              <h2 id="ac-process-title">Cómo funciona un encargo</h2>
              <ol>
                {steps.map(([title, detail]) => (
                  <li key={title}><h3>{title}</h3><p>{detail}</p></li>
                ))}
              </ol>
              <div className="ac-payment-panel">
                <p className="ac-payment-terms">
                  Para iniciar cualquier encargo, se paga un anticipo del <strong>50 % del total</strong>.
                  {' '}El <strong>50 % restante</strong> se paga cuando la obra esté terminada.
                </p>
                <QuoteLink>Cotizar por WhatsApp</QuoteLink>
              </div>
            </div>
          </section>

          <section className="ac-about-band ac-chapter" id="sobre-mi" aria-labelledby="ac-about-title">
            <div className="ac-shell ac-section ac-about">
              <div>
                <h2 id="ac-about-title">Sobre mí</h2>
                <p className="ac-about-intro">Soy Alejandro Díaz, el artista detrás de Ale Arte.</p>
                <p>Dibujo y pinto retratos a partir de fotos de familias y mascotas. También realizo murales, como los de la Biblioteca Municipal de Chita, Boyacá, donde trabajé temas como la lectura, la biodiversidad y la memoria del territorio.</p>
                <Link className="ac-text-link" to="/mapa">Explorar el mapa de murales <span aria-hidden="true">↗</span></Link>
              </div>
              <figure className="ac-about-portrait">
                <img src={artistPortrait} width={1235} height={1274} loading="lazy" decoding="async" alt="Alejandro Díaz de pie frente a su mural, que muestra una figura recostada sosteniendo una planta." />
                <figcaption>
                  Frente a <Link to="/obra/leer-el-territorio-proteger-la-vida">«Leer el territorio, proteger la vida»</Link>, en la Biblioteca Municipal de Chita, Boyacá.
                </figcaption>
              </figure>
            </div>
          </section>
        </div>
      </main>

      <footer className="ac-footer ac-shell">
        <p>Arte hecho a mano, pensado para quedarse.</p>
        <Link to="/">Volver a la galería</Link>
      </footer>
    </div>
  )
}
