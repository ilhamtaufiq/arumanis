import { useLandingCopy } from "../i18n";

import { useEffect, useRef, useState } from "react";

const featureMeta: Array<{ number: string; visual: string; link?: string }> = [
  { number: "01", visual: "water" },
  { number: "02", visual: "ai" },
  { number: "03", visual: "collab" },
  { number: "04", visual: "security" },
  {
    number: "05",
    visual: "survey",
    link: import.meta.env.VITE_ESURVEY_URL ?? "https://esurvey.cianjur.space",
  },
  {
    number: "06",
    visual: "pengawasan",
    link: "https://pengawasan.arumanis.cianjur.space",
  },
  {
    number: "07",
    visual: "arsgis",
    link: "https://arsgis.cianjur.space",
  },
];

function DeployVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      <defs>
        <clipPath id="deployClip">
          <rect x="30" y="20" width="140" height="120" rx="4" />
        </clipPath>
      </defs>
      
      {/* Container */}
      <rect x="30" y="20" width="140" height="120" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
      
      {/* Animated bars */}
      <g clipPath="url(#deployClip)">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <rect
            key={i}
            x="40"
            y={35 + i * 16}
            width="120"
            height="10"
            rx="2"
            fill="currentColor"
            opacity="0.15"
          >
            <animate
              attributeName="opacity"
              values="0.15;0.8;0.15"
              dur="2s"
              begin={`${i * 0.15}s`}
              repeatCount="indefinite"
            />
            <animate
              attributeName="width"
              values="20;120;20"
              dur="2s"
              begin={`${i * 0.15}s`}
              repeatCount="indefinite"
            />
          </rect>
        ))}
      </g>
      
      {/* Progress indicator */}
      <circle cx="100" cy="155" r="3" fill="currentColor" opacity="0.3">
        <animate attributeName="opacity" values="0.3;1;0.3" dur="1s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

function AIVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      {/* Central node */}
      <circle cx="100" cy="80" r="12" fill="currentColor">
        <animate attributeName="r" values="12;14;12" dur="2s" repeatCount="indefinite" />
      </circle>
      
      {/* Orbiting nodes */}
      {[0, 1, 2, 3, 4, 5].map((i) => {
        const angle = (i * 60) * (Math.PI / 180);
        const radius = 50;
        return (
          <g key={i}>
            {/* Connection line */}
            <line
              x1="100"
              y1="80"
              x2={100 + Math.cos(angle) * radius}
              y2={80 + Math.sin(angle) * radius}
              stroke="currentColor"
              strokeWidth="1"
              opacity="0.3"
            >
              <animate
                attributeName="opacity"
                values="0.3;0.8;0.3"
                dur="2s"
                begin={`${i * 0.3}s`}
                repeatCount="indefinite"
              />
            </line>
            
            {/* Outer node */}
            <circle
              cx={100 + Math.cos(angle) * radius}
              cy={80 + Math.sin(angle) * radius}
              r="6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <animate
                attributeName="r"
                values="6;8;6"
                dur="2s"
                begin={`${i * 0.3}s`}
                repeatCount="indefinite"
              />
            </circle>
          </g>
        );
      })}
      
      {/* Pulse rings */}
      <circle cx="100" cy="80" r="30" fill="none" stroke="currentColor" strokeWidth="1" opacity="0">
        <animate attributeName="r" values="20;60" dur="2s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0.5;0" dur="2s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

function CollabVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      {/* User A */}
      <g>
        <rect x="30" y="50" width="50" height="60" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="55" y="85" textAnchor="middle" fontSize="20" fontFamily="monospace" fill="currentColor">A</text>
        <circle cx="55" cy="35" r="12" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
      
      {/* User B */}
      <g>
        <rect x="120" y="50" width="50" height="60" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="145" y="85" textAnchor="middle" fontSize="20" fontFamily="monospace" fill="currentColor">B</text>
        <circle cx="145" cy="35" r="12" fill="none" stroke="currentColor" strokeWidth="2" />
      </g>
      
      {/* Connection */}
      <line x1="80" y1="80" x2="120" y2="80" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4">
        <animate attributeName="stroke-dashoffset" values="0;-8" dur="0.5s" repeatCount="indefinite" />
      </line>
      
      {/* Data packet */}
      <circle r="4" fill="currentColor">
        <animateMotion dur="1.5s" repeatCount="indefinite">
          <mpath href="#dataPath" />
        </animateMotion>
      </circle>
      <path id="dataPath" d="M 80 80 L 120 80" fill="none" />
      
      {/* Sync indicator */}
      <g transform="translate(100, 130)">
        <circle r="6" fill="none" stroke="currentColor" strokeWidth="2">
          <animate attributeName="r" values="6;10;6" dur="1s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="1;0.3;1" dur="1s" repeatCount="indefinite" />
        </circle>
      </g>
    </svg>
  );
}

function SecurityVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      {/* Shield */}
      <path
        d="M 100 20 L 150 40 L 150 90 Q 150 130 100 145 Q 50 130 50 90 L 50 40 Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      
      {/* Inner shield */}
      <path
        d="M 100 35 L 135 50 L 135 85 Q 135 115 100 128 Q 65 115 65 85 L 65 50 Z"
        fill="currentColor"
        opacity="0.1"
      >
        <animate attributeName="opacity" values="0.1;0.2;0.1" dur="2s" repeatCount="indefinite" />
      </path>
      
      {/* Lock icon */}
      <rect x="85" y="70" width="30" height="25" rx="3" fill="currentColor" />
      <path
        d="M 90 70 L 90 60 Q 90 50 100 50 Q 110 50 110 60 L 110 70"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      
      {/* Keyhole */}
      <circle cx="100" cy="80" r="4" fill="var(--primary-foreground)" />
      <rect x="98" y="82" width="4" height="8" fill="var(--primary-foreground)" />
      
      {/* Scan lines */}
      <line x1="60" y1="60" x2="140" y2="60" stroke="currentColor" strokeWidth="1" opacity="0">
        <animate attributeName="y1" values="40;120;40" dur="3s" repeatCount="indefinite" />
        <animate attributeName="y2" values="40;120;40" dur="3s" repeatCount="indefinite" />
        <animate attributeName="opacity" values="0;0.5;0" dur="3s" repeatCount="indefinite" />
      </line>
    </svg>
  );
}

function WaterVisual() {
  const { copy } = useLandingCopy();
  return (
    <svg viewBox="0 0 240 180" className="w-full h-full" role="img" aria-label={copy.features.waterAlt}>
      <defs>
        <linearGradient id="waterFill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.28" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.05" />
        </linearGradient>
      </defs>
      <path d="M20 146h200" stroke="currentColor" strokeOpacity="0.18" />
      <path d="M28 146c18-17 35-17 53 0 18-17 35-17 53 0 18-17 35-17 53 0" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.55">
        <animate attributeName="stroke-dashoffset" from="0" to="-28" dur="2.5s" repeatCount="indefinite" />
      </path>
      <path d="M48 72h62v74H48z" fill="url(#waterFill)" stroke="currentColor" strokeWidth="2" />
      <path d="M44 72h70" stroke="currentColor" strokeWidth="3" />
      <path d="M58 63c0-12 8-19 21-19h9c8 0 13 4 16 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M78 91v35" stroke="currentColor" strokeWidth="2" opacity="0.35" />
      <path d="M69 109h18M69 119h18" stroke="currentColor" strokeWidth="2" opacity="0.35" />
      <path d="M141 92c0-17 13-30 30-30s30 13 30 30v54h-60z" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M134 92h74" stroke="currentColor" strokeWidth="3" />
      <path d="M156 77h30M156 87h30" stroke="currentColor" strokeWidth="2" opacity="0.35" />
      <circle cx="171" cy="119" r="7" fill="currentColor" opacity="0.12" stroke="currentColor" strokeWidth="2" />
      <path d="M171 115v8M167 119h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      {[0, 1, 2].map((i) => (
        <path key={i} d="M128 31c0 7-6 11-6 17 0 6 5 10 11 10s11-4 11-10c0-6-6-10-6-17" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.7">
          <animateTransform attributeName="transform" type="translate" values={`0 ${i * 5};0 ${i * 5 - 8};0 ${i * 5}`} dur="2s" begin={`${i * 0.35}s`} repeatCount="indefinite" />
        </path>
      ))}
    </svg>
  );
}

function SurveyVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      {/* Clipboard */}
      <rect x="55" y="25" width="90" height="115" rx="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="80" y="18" width="40" height="14" rx="4" fill="none" stroke="currentColor" strokeWidth="2" />

      {/* Checklist */}
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="68" y={52 + i * 24} width="12" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="2" />
          <path
            d={`M 70 ${58 + i * 24} l 3 3 l 5 -6`}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <animate attributeName="opacity" values="0.25;1;0.25" dur="2s" begin={`${i * 0.4}s`} repeatCount="indefinite" />
          </path>
          <line x1="88" y1={58 + i * 24} x2={118 - i * 8} y2={58 + i * 24} stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity="0.4" />
        </g>
      ))}

      {/* Map pin */}
      <g>
        <path
          d="M 158 105 c 0 12 -14 22 -14 22 s -14 -10 -14 -22 a 14 14 0 0 1 28 0 z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="144" cy="105" r="5" fill="currentColor">
          <animate attributeName="r" values="5;6.5;5" dur="2s" repeatCount="indefinite" />
        </circle>
        <ellipse cx="144" cy="133" rx="10" ry="3" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
      </g>
    </svg>
  );
}

function PengawasanVisual() {
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      {/* Bingkai foto dokumentasi */}
      <rect x="35" y="25" width="110" height="85" rx="6" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="62" cy="48" r="8" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.7">
        <animate attributeName="opacity" values="0.35;0.85;0.35" dur="2.5s" repeatCount="indefinite" />
      </circle>
      <path
        d="M 35 110 L 70 70 L 95 95 L 115 75 L 145 110"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        opacity="0.55"
      />

      {/* Pin GPS */}
      <g>
        <path
          d="M 172 78 c 0 12 -14 22 -14 22 s -14 -10 -14 -22 a 14 14 0 0 1 28 0 z"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        />
        <circle cx="158" cy="78" r="5" fill="currentColor">
          <animate attributeName="r" values="5;6.5;5" dur="2s" repeatCount="indefinite" />
        </circle>
        <ellipse cx="158" cy="106" rx="10" ry="3" fill="none" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
      </g>

      {/* Bilah progres milestone 0% sampai 100% */}
      <rect x="35" y="128" width="130" height="8" rx="4" fill="none" stroke="currentColor" strokeWidth="2" opacity="0.35" />
      <rect x="35" y="128" width="65" height="8" rx="4" fill="currentColor" opacity="0.7">
        <animate attributeName="width" values="33;98;130;33" dur="4s" repeatCount="indefinite" />
      </rect>
      {[35, 67.5, 100, 132.5, 165].map((x) => (
        <line key={x} x1={x} y1="124" x2={x} y2="140" stroke="currentColor" strokeWidth="1.5" opacity="0.4" />
      ))}
    </svg>
  );
}

function ArsgisVisual() {
  const pipes = [
    "M 20 125 H 70 V 75 H 120 V 35 H 180",
    "M 70 100 H 145 V 125 H 180",
    "M 120 55 H 160 V 90",
  ];
  const nodes: Array<[number, number]> = [
    [20, 125],
    [70, 75],
    [120, 35],
    [180, 35],
    [145, 125],
    [160, 90],
  ];
  return (
    <svg viewBox="0 0 200 160" className="w-full h-full">
      {/* Jalur pipa */}
      {pipes.map((d) => (
        <path key={`base-${d}`} d={d} fill="none" stroke="currentColor" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.14" />
      ))}
      {pipes.map((d) => (
        <path
          key={`flow-${d}`}
          d={d}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="6 8"
          opacity="0.75"
        >
          <animate attributeName="stroke-dashoffset" from="28" to="0" dur="1.6s" repeatCount="indefinite" />
        </path>
      ))}

      {/* Node jaringan */}
      {nodes.map(([cx, cy], i) => (
        <g key={`${cx}-${cy}`}>
          <circle cx={cx} cy={cy} r="6" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx={cx} cy={cy} r="2" fill="currentColor">
            <animate attributeName="opacity" values="0.3;1;0.3" dur="2s" begin={`${i * 0.3}s`} repeatCount="indefinite" />
          </circle>
        </g>
      ))}

      {/* Tetes air di node ujung */}
      <path
        d="M 180 8 c 0 6 -5 9 -5 14 c 0 5 4 8 5 8 s 5 -3 5 -8 c 0 -5 -5 -8 -5 -14"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        opacity="0.8"
      >
        <animateTransform attributeName="transform" type="translate" values="0 0;0 -3;0 0" dur="2s" repeatCount="indefinite" />
      </path>
    </svg>
  );
}

function AnimatedVisual({ type }: { type: string }) {
  switch (type) {
    case "water":
      return <WaterVisual />;
    case "survey":
      return <SurveyVisual />;
    case "pengawasan":
      return <PengawasanVisual />;
    case "arsgis":
      return <ArsgisVisual />;
    case "deploy":
      return <DeployVisual />;
    case "ai":
      return <AIVisual />;
    case "collab":
      return <CollabVisual />;
    case "security":
      return <SecurityVisual />;
    default:
      return <DeployVisual />;
  }
}

type FeatureCardData = {
  number: string;
  visual: string;
  link?: string;
  title: string;
  description: string;
  linkLabel?: string;
};

function FeatureCard({ feature, index }: { feature: FeatureCardData; index: number }) {
  const { copy } = useLandingCopy();
  const [isVisible, setIsVisible] = useState(false);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true);
      },
      { threshold: 0.2 }
    );

    if (cardRef.current) observer.observe(cardRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={cardRef}
      className={`group relative transition-all duration-700 ${
        isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-12"
      }`}
      style={{ transitionDelay: `${index * 100}ms` }}
    >
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 py-12 lg:py-20 border-b border-foreground/10">
        {/* Number */}
        <div className="shrink-0">
          <span className="font-mono text-sm text-muted-foreground">{feature.number}</span>
        </div>
        
        {/* Content */}
        <div className="flex-1 grid lg:grid-cols-2 gap-8 items-center">
          <div>
            <h3 className="text-3xl lg:text-4xl font-display mb-4 group-hover:translate-x-2 transition-transform duration-500">
              {feature.title}
            </h3>
            <p className="text-lg text-muted-foreground leading-relaxed">
              {feature.description}
            </p>
            {feature.link ? (
              <a
                href={feature.link}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-2 mt-6 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
              >
                {feature.linkLabel || copy.features.openApp}
                <span aria-hidden="true">→</span>
              </a>
            ) : null}
          </div>
          
          {/* Visual */}
          <div className="flex justify-center lg:justify-end">
            <div className="w-48 h-40 text-primary">
              <AnimatedVisual type={feature.visual} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function FeaturesSection() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLDivElement>(null);
  const { copy } = useLandingCopy();
  const features: FeatureCardData[] = featureMeta.map((meta, i) => ({
    ...meta,
    ...copy.features.items[i],
  }));

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setIsVisible(true);
      },
      { threshold: 0.1 }
    );

    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="features"
      ref={sectionRef}
      className="relative py-24 lg:py-32"
    >
      <div className="max-w-[1400px] mx-auto px-6 lg:px-12">
        {/* Header */}
        <div className="mb-16 lg:mb-24">
          <span className="inline-flex items-center gap-3 text-sm font-mono text-muted-foreground mb-6">
            <span className="w-8 h-px bg-primary" />
            {copy.features.eyebrow}
          </span>
          <h2
            className={`text-4xl lg:text-6xl font-display tracking-tight transition-all duration-700 ${
              isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"
            }`}
          >
            {copy.features.title}
            <br />
            <span className="text-muted-foreground">{copy.features.titleMuted}</span>
          </h2>
        </div>

        {/* Features List */}
        <div>
          {features.map((feature, index) => (
            <FeatureCard key={feature.number} feature={feature} index={index} />
          ))}
        </div>
      </div>
    </section>
  );
}
