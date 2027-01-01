
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";
import { usePublicLocale } from "@/features/public/i18n/use-public-locale";
import { AnchorLink } from "./anchor-link";


const heroStats = [
  { value: "32", label: "kecamatan terpantau", company: "Kab. Cianjur" },
  { value: "360", label: "desa & kelurahan", company: "Wilayah layanan" },
  { value: "12+", label: "modul terintegrasi", company: "arumanis" },
  { value: "1", label: "portal data terpadu", company: "Air minum & sanitasi" },
];

export function HeroSection() {
  const { messages } = usePublicLocale();
  const copy = messages.landing.shell.hero;

  return (
    <section className="relative min-h-svh flex flex-col justify-center overflow-hidden">
      {/* Ilustrasi program sebagai background hero, dengan gradien agar judul dan tombol tetap terbaca */}
      <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
        <img
          src="/images/hero-arumanis-768.webp"
          srcSet="/images/hero-arumanis-480.webp 480w, /images/hero-arumanis-768.webp 768w, /images/hero-arumanis.webp 1280w"
          sizes="100vw"
          alt=""
          width={1280}
          height={720}
          decoding="async"
          fetchPriority="high"
          className="h-full w-full object-cover object-[75%_center] lg:object-right dark:opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/90 via-background/60 to-background/90 lg:bg-gradient-to-r lg:from-background lg:from-30% lg:via-background/65 lg:via-58% lg:to-background/0" />
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-background via-background/70 to-transparent" />
      </div>

      {/* Subtle grid lines */}
      <div aria-hidden="true" className="absolute inset-0 overflow-hidden pointer-events-none opacity-30">
        {[...Array(8)].map((_, i) => (
          <div
            key={`h-${i}`}
            className="absolute h-px bg-foreground/10"
            style={{
              top: `${12.5 * (i + 1)}%`,
              left: 0,
              right: 0,
            }}
          />
        ))}
        {[...Array(12)].map((_, i) => (
          <div
            key={`v-${i}`}
            className="absolute w-px bg-foreground/10"
            style={{
              left: `${8.33 * (i + 1)}%`,
              top: 0,
              bottom: 0,
            }}
          />
        ))}
      </div>
      
      <div className="relative z-10 max-w-[1400px] mx-auto px-6 lg:px-12 pt-28 pb-16 lg:pt-32 lg:pb-20">
        {/* Eyebrow */}
        <div className="mb-8">
          <span className="inline-flex items-center gap-3 text-sm font-mono text-muted-foreground">
            <span className="w-8 h-px bg-primary" />
            {copy.eyebrow}
          </span>
        </div>

        {/* Main headline */}
        <div className="mb-12">
          {/* Ukuran juga dibatasi tinggi layar supaya tombol CTA tetap terlihat di laptop 768px */}
          <h1 className="text-[clamp(2.5rem,min(8vw,12vh),7rem)] font-display leading-[0.95] tracking-tight text-foreground">
            <span className="block">{copy.titleLine}</span>
            <span className="block">{copy.titleLine2}</span>
          </h1>
        </div>

        <p className="mb-8 max-w-xl text-sm leading-relaxed text-muted-foreground">
          {copy.unofficialNote}
        </p>

        {/* Description */}
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-24 items-end">
          <p className="text-xl lg:text-2xl text-muted-foreground leading-relaxed max-w-xl">
            {copy.description}
          </p>

          {/* CTAs */}
          <div className="flex flex-col sm:flex-row items-start gap-4">
            <Button
              size="lg"
              asChild
              className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 h-14 text-base rounded-full group"
            >
              <AnchorLink href="#features">
                {copy.ctaProgram}
                <ArrowRight className="w-4 h-4 ml-2 transition-transform group-hover:translate-x-1" />
              </AnchorLink>
            </Button>
            <Button
              size="lg"
              variant="outline"
              asChild
              className="h-14 px-8 text-base rounded-full border-foreground/20 hover:bg-foreground/5"
            >
              <Link to="/publikasi">{copy.ctaPublications}</Link>
            </Button>
          </div>
        </div>
        
      </div>
      
      {/* Statistik hero statis: empat angka sekali tampil, tidak berputar. */}
      <div className="relative z-10 mx-auto w-full max-w-[1400px] px-6 pb-16 lg:px-12 lg:pb-20">
        <dl className="grid grid-cols-2 gap-x-8 gap-y-6 border-t border-foreground/10 pt-8 lg:grid-cols-4">
          {heroStats.map((stat) => (
            <div key={stat.company} className="flex items-baseline gap-3">
              <dd className="font-display text-4xl lg:text-5xl">{stat.value}</dd>
              <dt className="text-sm text-muted-foreground">
                {stat.label}
                <span className="mt-1 block text-xs">{stat.company}</span>
              </dt>
            </div>
          ))}
        </dl>
      </div>
      
    </section>
  );
}
