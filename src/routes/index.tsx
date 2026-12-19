import { createFileRoute } from '@tanstack/react-router'
import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { usePageSeo } from '@/hooks/use-page-seo'
import { buildOrganizationJsonLd } from '@/lib/seo'
import { usePublicLocale } from '@/features/public/i18n/use-public-locale'
import { useLandingCopy } from '@/features/landing-v2/i18n'
import '../features/landing-v2/landing-v2.css'
import { Navigation } from '@/features/landing-v2/components/navigation'
import { HeroSection } from '@/features/landing-v2/components/hero-section'
import { FloatingDriplet } from '@/features/landing-v2/components/floating-driplet'

// Code-split below-the-fold landing sections to reduce initial JS payload by ~80%
const FeaturesSection = lazy(() =>
  import('@/features/landing-v2/components/features-section').then((m) => ({ default: m.FeaturesSection }))
)
const HowItWorksSection = lazy(() =>
  import('@/features/landing-v2/components/how-it-works-section').then((m) => ({ default: m.HowItWorksSection }))
)
const InfrastructureSection = lazy(() =>
  import('@/features/landing-v2/components/infrastructure-section').then((m) => ({ default: m.InfrastructureSection }))
)
const MetricsSection = lazy(() =>
  import('@/features/landing-v2/components/metrics-section').then((m) => ({ default: m.MetricsSection }))
)
const IntegrationsSection = lazy(() =>
  import('@/features/landing-v2/components/integrations-section').then((m) => ({ default: m.IntegrationsSection }))
)
const SecuritySection = lazy(() =>
  import('@/features/landing-v2/components/security-section').then((m) => ({ default: m.SecuritySection }))
)
const DevelopersSection = lazy(() =>
  import('@/features/landing-v2/components/developers-section').then((m) => ({ default: m.DevelopersSection }))
)
const TestimonialsSection = lazy(() =>
  import('@/features/landing-v2/components/testimonials-section').then((m) => ({ default: m.TestimonialsSection }))
)
const LatestPublikasiSection = lazy(() =>
  import('@/features/landing-v2/components/latest-publikasi-section').then((m) => ({ default: m.LatestPublikasiSection }))
)
const CtaSection = lazy(() =>
  import('@/features/landing-v2/components/cta-section').then((m) => ({ default: m.CtaSection }))
)
const FooterSection = lazy(() =>
  import('@/features/landing-v2/components/footer-section').then((m) => ({ default: m.FooterSection }))
)
const InformasiPublikModal = lazy(() =>
  import('@/features/informasi/components/InformasiPublikModal').then((m) => ({ default: m.InformasiPublikModal }))
)
const LandingContactSection = lazy(() =>
  import('@/features/public/components/landing-contact-section').then((m) => ({ default: m.LandingContactSection }))
)

export const Route = createFileRoute('/')({
  component: LandingPage,
})

/**
 * Bagian di bawah lipatan baru dimuat saat mendekati layar (IntersectionObserver),
 * bukan semuanya sekaligus sesudah hero. Placeholder menjaga id jangkar nav dan
 * tinggi kasar bagian supaya lompatan anchor tetap bekerja dan layout tidak
 * banyak bergeser. Tanpa IntersectionObserver, bagian langsung dimuat.
 */
function BagianTertunda({
  id,
  tinggiKasar,
  children,
}: {
  id?: string
  tinggiKasar: string
  children: ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [tampil, setTampil] = useState(false)

  useEffect(() => {
    if (tampil) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setTampil(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setTampil(true)
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [tampil])

  if (!tampil) {
    return <div id={id} ref={ref} aria-hidden="true" style={{ minHeight: tinggiKasar }} />
  }
  return <Suspense fallback={<div id={id} aria-hidden="true" style={{ minHeight: tinggiKasar }} />}>{children}</Suspense>
}

/** Modal informasi publik dimuat saat browser idle, tidak berebut dengan hero. */
function ModalTertunda() {
  const [tampil, setTampil] = useState(false)
  useEffect(() => {
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number
      cancelIdleCallback?: (id: number) => void
    }
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setTampil(true), { timeout: 3000 })
      return () => w.cancelIdleCallback?.(id)
    }
    const t = window.setTimeout(() => setTampil(true), 1500)
    return () => window.clearTimeout(t)
  }, [])
  if (!tampil) return null
  return (
    <Suspense fallback={null}>
      <InformasiPublikModal />
    </Suspense>
  )
}

function LandingPage() {
  const { copy } = useLandingCopy()
  usePageSeo({
    title: copy.seo.title,
    description: copy.seo.description,
    url: typeof window !== 'undefined' ? `${window.location.origin}/` : undefined,
    type: 'website',
    jsonLd: buildOrganizationJsonLd(),
  })

  const { messages } = usePublicLocale()

  return (
    <div id="top" className="landing-v2 noise-overlay relative min-h-svh overflow-x-hidden antialiased">
      <Navigation />
      <FloatingDriplet />
      <main>
        <HeroSection />
        <BagianTertunda id="features" tinggiKasar="120vh">
          <FeaturesSection />
        </BagianTertunda>
        <BagianTertunda id="how-it-works" tinggiKasar="100vh">
          <HowItWorksSection />
        </BagianTertunda>
        <BagianTertunda tinggiKasar="90vh">
          <InfrastructureSection />
        </BagianTertunda>
        <BagianTertunda tinggiKasar="70vh">
          <MetricsSection />
        </BagianTertunda>
        <BagianTertunda id="integrations" tinggiKasar="80vh">
          <IntegrationsSection />
        </BagianTertunda>
        <BagianTertunda id="security" tinggiKasar="80vh">
          <SecuritySection />
        </BagianTertunda>
        <BagianTertunda id="developers" tinggiKasar="80vh">
          <DevelopersSection />
        </BagianTertunda>
        <BagianTertunda tinggiKasar="80vh">
          <TestimonialsSection />
        </BagianTertunda>
        <BagianTertunda id="publikasi" tinggiKasar="90vh">
          <LatestPublikasiSection />
        </BagianTertunda>
        <BagianTertunda id="cta" tinggiKasar="60vh">
          <CtaSection />
        </BagianTertunda>
        <BagianTertunda tinggiKasar="80vh">
          <LandingContactSection copy={messages.landing.contact} />
        </BagianTertunda>
      </main>
      <BagianTertunda tinggiKasar="60vh">
        <FooterSection />
      </BagianTertunda>
      <ModalTertunda />
    </div>
  )
}
