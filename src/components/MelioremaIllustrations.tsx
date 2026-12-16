export function InclusiveCommunityIllustration() {
  return (
    <svg
      viewBox="0 0 360 190"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Ilustrasi komunitas pembaca inklusif dengan buku terbuka dan cahaya pengetahuan"
      className="w-full h-full max-w-[320px] block"
    >
      <defs>
        <linearGradient id="melBookGlow" x1="180" y1="18" x2="180" y2="145" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D9A441" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#EEF3EB" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Soft sage-cream hill backdrop */}
      <path
        d="M16 164C76 132 134 148 202 134C270 120 318 134 348 156V180H16V164Z"
        fill="#DCE6D6"
      />
      <path
        d="M52 170C120 142 248 144 334 170V182H52V170Z"
        fill="#C8D8C1"
      />

      {/* Botanical leaves */}
      <path d="M52 146C34 126 30 96 42 78C56 96 60 124 52 146Z" fill="#7D9B72" />
      <path d="M64 144C62 114 72 86 88 74C92 98 82 126 64 144Z" fill="#285442" />
      <path d="M294 146C296 116 308 90 324 80C328 104 316 130 294 146Z" fill="#7D9B72" />
      <path d="M308 148C322 128 336 114 348 112C344 130 328 142 308 148Z" fill="#285442" />

      {/* Warm knowledge glow above open book */}
      <ellipse cx="184" cy="96" rx="92" ry="62" fill="url(#melBookGlow)" />

      {/* Inclusive community readers silhouette group */}
      {/* Left reader standing with audio headphones */}
      <circle cx="98" cy="92" r="10" fill="#48246A" />
      <path d="M88 90C88 81 108 81 108 90" stroke="#D9A441" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M84 134C84 114 112 114 112 134V152H84V134Z" fill="#285442" />

      {/* Right reader using wheelchair */}
      <circle cx="272" cy="94" r="10" fill="#285442" />
      <path d="M259 112C259 105 284 105 284 115V134H259V112Z" fill="#48246A" />
      <circle cx="268" cy="144" r="16" stroke="#285442" strokeWidth="4" fill="#F6F3EA" />
      <circle cx="268" cy="144" r="4" fill="#D9A441" />

      {/* Radiant Open Meliorema Book in Center */}
      <path
        d="M116 106L182 122V164L112 149C107 148 105 144 106 139L116 106Z"
        fill="#285442"
      />
      <path
        d="M252 106L186 122V164L256 149C261 148 263 144 262 139L252 106Z"
        fill="#48246A"
      />
      <path d="M121 112L180 126V158L118 144L121 112Z" fill="#FFFFFF" />
      <path d="M247 112L188 126V158L250 144L247 112Z" fill="#F6F3EA" />
      <rect x="182" y="122" width="4" height="42" rx="2" fill="#D9A441" />

      {/* Text lines inside pages */}
      <line x1="131" y1="125" x2="167" y2="133" stroke="#A8B8A0" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="129" y1="134" x2="167" y2="142" stroke="#A8B8A0" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="201" y1="133" x2="237" y2="125" stroke="#B99BCB" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="201" y1="142" x2="239" y2="134" stroke="#B99BCB" strokeWidth="2.5" strokeLinecap="round" />

      {/* Guiding stars */}
      <path d="M184 28L189 42L203 47L189 52L184 66L179 52L165 47L179 42L184 28Z" fill="#D9A441" />
      <path d="M142 54L144.5 60.5L151 63L144.5 65.5L142 72L139.5 65.5L133 63L139.5 60.5L142 54Z" fill="#D9A441" fillOpacity="0.85" />
      <path d="M226 56L228 61.5L233.5 63.5L228 65.5L226 71L224 65.5L218.5 63.5L224 61.5L226 56Z" fill="#48246A" fillOpacity="0.65" />
    </svg>
  );
}
