export function HeroReadingIllustration() {
  return (
    <svg
      viewBox="0 0 640 460"
      preserveAspectRatio="xMidYMid slice"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Ilustrasi suasana hangat seseorang membaca buku di sudut Perpustakaan Meliorema"
      className="w-full h-full block"
    >
      <defs>
        <linearGradient id="heroBg" x1="0" y1="0" x2="640" y2="460" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDF9F5" />
          <stop offset="55%" stopColor="#F5ECF7" />
          <stop offset="100%" stopColor="#EAE0F2" />
        </linearGradient>
        <linearGradient id="sunGlow" x1="275" y1="45" x2="435" y2="405" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FBE6B2" stopOpacity="0.88" />
          <stop offset="58%" stopColor="#F7DDA0" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#F8F3F0" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="wavePlum" x1="0" y1="380" x2="640" y2="460" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#D7C1E5" />
          <stop offset="100%" stopColor="#B99BCB" />
        </linearGradient>
      </defs>

      {/* Soft cream-lavender backdrop */}
      <rect width="640" height="460" fill="url(#heroBg)" />

      {/* Sunlit arched library window with safe top margin */}
      <path
        d="M242 74C242 42 268 18 300 18H332C364 18 390 42 390 74V292H242V74Z"
        fill="#FFF8E8"
        stroke="#DFBA73"
        strokeOpacity="0.55"
        strokeWidth="4"
      />
      <line x1="316" y1="22" x2="316" y2="292" stroke="#E8C988" strokeWidth="3" />
      <line x1="244" y1="132" x2="388" y2="132" stroke="#E8C988" strokeWidth="3" />
      <line x1="244" y1="208" x2="388" y2="208" stroke="#E8C988" strokeWidth="3" />

      {/* Warm golden sunbeam */}
      <path d="M242 74L390 74L508 416H156L242 74Z" fill="url(#sunGlow)" />

      {/* Cozy bookshelves on right */}
      <rect x="424" y="42" width="192" height="316" rx="14" fill="#E6D8EC" />
      <rect x="436" y="56" width="168" height="58" rx="6" fill="#F8F3F0" />
      <rect x="436" y="128" width="168" height="58" rx="6" fill="#F8F3F0" />
      <rect x="436" y="200" width="168" height="58" rx="6" fill="#F8F3F0" />
      <rect x="436" y="272" width="168" height="58" rx="6" fill="#F8F3F0" />

      {/* Shelf 1 books */}
      <rect x="444" y="68" width="14" height="44" rx="3" fill="#48246A" />
      <rect x="462" y="74" width="12" height="38" rx="3" fill="#B99BCB" />
      <rect x="478" y="66" width="16" height="46" rx="3" fill="#D9A441" />
      <rect x="498" y="72" width="12" height="40" rx="3" fill="#6F4597" />
      <rect x="514" y="70" width="15" height="42" rx="3" fill="#C9A8DE" />
      <rect x="536" y="76" width="13" height="36" rx="3" fill="#48246A" />
      <rect x="553" y="68" width="14" height="44" rx="3" fill="#E5B960" />
      <rect x="572" y="73" width="15" height="39" rx="3" fill="#8C62B0" />

      {/* Shelf 2 books */}
      <rect x="444" y="142" width="16" height="42" rx="3" fill="#D9A441" />
      <rect x="464" y="136" width="13" height="48" rx="3" fill="#48246A" />
      <rect x="481" y="144" width="14" height="40" rx="3" fill="#B99BCB" />
      <rect x="500" y="139" width="16" height="45" rx="3" fill="#7D52A3" />
      <rect x="524" y="142" width="12" height="42" rx="3" fill="#E5B960" />
      <rect x="541" y="137" width="16" height="47" rx="3" fill="#48246A" />
      <rect x="562" y="145" width="15" height="39" rx="3" fill="#B99BCB" />

      {/* Shelf 3 books */}
      <rect x="444" y="212" width="13" height="44" rx="3" fill="#7D52A3" />
      <rect x="461" y="208" width="16" height="48" rx="3" fill="#48246A" />
      <rect x="482" y="216" width="14" height="40" rx="3" fill="#D9A441" />
      <rect x="501" y="210" width="14" height="46" rx="3" fill="#B99BCB" />
      <rect x="520" y="214" width="17" height="42" rx="3" fill="#48246A" />
      <rect x="545" y="209" width="14" height="47" rx="3" fill="#E5B960" />

      {/* Warm plant on left */}
      <path d="M114 326C98 298 94 268 104 250C120 264 126 294 122 326Z" fill="#7E9C6F" />
      <path d="M126 325C123 290 132 256 148 242C154 266 146 302 134 325Z" fill="#638356" />
      <path d="M136 329C146 304 164 286 180 282C174 304 156 322 140 329Z" fill="#8EAD7F" />
      <rect x="102" y="322" width="54" height="48" rx="12" fill="#E8D8EE" stroke="#B99BCB" strokeWidth="2" />

      {/* Small side stack of books */}
      <rect x="176" y="348" width="70" height="15" rx="4" fill="#48246A" />
      <rect x="181" y="333" width="62" height="15" rx="4" fill="#D9A441" />
      <rect x="186" y="319" width="54" height="14" rx="4" fill="#B99BCB" />

      {/* Cozy plum-lavender reading pouf */}
      <path
        d="M226 372C226 300 284 248 366 248C448 248 510 298 510 372C510 403 482 420 444 420H284C248 420 226 403 226 372Z"
        fill="#8E67B0"
      />
      <path
        d="M245 379C245 318 298 272 368 272C438 272 490 317 490 379C490 403 466 416 434 416H294C264 416 245 403 245 379Z"
        fill="#A47FC3"
      />

      {/* Reader seated comfortably with smooth organic contours */}
      {/* Legs / cozy plum pants */}
      <path
        d="M312 332C280 332 264 358 274 382C284 402 334 402 378 394C406 388 420 370 414 352C406 334 350 332 312 332Z"
        fill="#48246A"
      />
      {/* Warm cream sweater */}
      <path
        d="M326 246C326 218 346 202 374 202C402 202 420 220 422 248L428 312C428 332 408 344 374 344C340 344 320 332 320 310L326 246Z"
        fill="#FAF2EA"
        stroke="#E4D4CE"
        strokeWidth="2"
      />
      {/* Hair back with softer flowing silhouette */}
      <path
        d="M322 174C322 132 350 108 380 108C412 108 438 136 438 178C438 214 426 238 412 248H336C326 232 322 206 322 174Z"
        fill="#533442"
      />
      {/* Neck */}
      <rect x="366" y="186" width="16" height="20" rx="8" fill="#FCE2D2" />
      {/* Head / warm face */}
      <circle cx="374" cy="164" r="32" fill="#FCE2D2" />
      {/* Soft side hair framing */}
      <path
        d="M340 162C340 132 358 114 380 114C402 114 416 130 414 156C404 148 390 142 374 148C358 154 350 158 340 162Z"
        fill="#533442"
      />
      {/* Gentle happy eyes & soft blush */}
      <path d="M358 167C361 163 367 163 370 167" stroke="#4E313D" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M380 167C383 163 389 163 392 167" stroke="#4E313D" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="356" cy="174" r="4.5" fill="#F6B5A7" fillOpacity="0.65" />
      <circle cx="394" cy="174" r="4.5" fill="#F6B5A7" fillOpacity="0.65" />
      <path d="M369 179C372 183 378 183 381 179" stroke="#C96F63" strokeWidth="2.2" strokeLinecap="round" />

      {/* Arms hugging the book naturally */}
      <path d="M326 248C310 264 302 284 306 298" stroke="#FAF2EA" strokeWidth="18" strokeLinecap="round" />
      <path d="M418 248C430 264 434 284 426 298" stroke="#FAF2EA" strokeWidth="18" strokeLinecap="round" />

      {/* Open Meliorema Book in Reader's hands */}
      <path
        d="M306 266L360 278V336L304 324C298 322 296 316 298 310L306 266Z"
        fill="#48246A"
      />
      <path
        d="M414 266L360 278V336L416 324C422 322 424 316 422 310L414 266Z"
        fill="#5D3386"
      />
      <path d="M311 273L358 282V329L309 319L311 273Z" fill="#FFFDF9" />
      <path d="M409 273L362 282V329L411 319L409 273Z" fill="#F8F3F0" />
      {/* Gold star emblem on book */}
      <path
        d="M387 295L389.5 301L395.5 303.5L389.5 306L387 312L384.5 306L378.5 303.5L384.5 301L387 295Z"
        fill="#D9A441"
      />
      {/* Reader hands */}
      <circle cx="308" cy="304" r="9" fill="#FCE2D2" />
      <circle cx="412" cy="304" r="9" fill="#FCE2D2" />

      {/* Curled sleeping ginger cat */}
      <ellipse cx="478" cy="396" rx="40" ry="22" fill="#E89D4F" />
      <circle cx="496" cy="386" r="16" fill="#F1AD63" />
      <path d="M484 376L488 363L496 372Z" fill="#E89D4F" />
      <path d="M500 372L508 363L511 376Z" fill="#E89D4F" />
      <path d="M488 387C491 390 494 390 496 387" stroke="#6E3B18" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M501 387C504 390 507 390 509 387" stroke="#6E3B18" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M440 400C424 400 418 388 428 381" stroke="#E89D4F" strokeWidth="9" strokeLinecap="round" />

      {/* Warm gold floating stars */}
      <path d="M118 88L122 98L132 102L122 106L118 116L114 106L104 102L114 98L118 88Z" fill="#D9A441" />
      <path d="M204 142L206.5 148.5L213 151L206.5 153.5L204 160L201.5 153.5L195 151L201.5 148.5L204 142Z" fill="#D9A441" fillOpacity="0.85" />

      {/* Gentle curved lavender floor wave */}
      <path
        d="M0 416C125 386 238 434 376 412C490 394 575 408 640 400V460H0V416Z"
        fill="url(#wavePlum)"
        fillOpacity="0.55"
      />
    </svg>
  );
}

export function CategoryENovelArt() {
  return (
    <svg viewBox="0 0 120 96" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-20 h-16">
      <circle cx="60" cy="48" r="40" fill="#B99BCB" fillOpacity="0.24" />
      <path
        d="M22 30L58 38V78L20 70C17 69 16 67 16 64V34C16 31 19 29 22 30Z"
        fill="#48246A"
      />
      <path
        d="M98 30L62 38V78L100 70C103 69 104 67 104 64V34C104 31 101 29 98 30Z"
        fill="#6A3E93"
      />
      <path d="M25 34L57 41V72L25 65V34Z" fill="#FFFFFF" />
      <path d="M95 34L63 41V72L95 65V34Z" fill="#F8F3F0" />
      <line x1="31" y1="45" x2="49" y2="49" stroke="#B99BCB" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="31" y1="53" x2="49" y2="57" stroke="#B99BCB" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="71" y1="49" x2="89" y2="45" stroke="#B99BCB" strokeWidth="2.5" strokeLinecap="round" />
      <line x1="71" y1="57" x2="89" y2="53" stroke="#B99BCB" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M60 14L63 22L71 25L63 28L60 36L57 28L49 25L57 22L60 14Z" fill="#D9A441" />
    </svg>
  );
}

export function CategoryMetaPopArt() {
  return (
    <svg viewBox="0 0 120 96" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-20 h-16">
      <circle cx="60" cy="48" r="40" fill="#D9A441" fillOpacity="0.22" />
      <rect x="34" y="16" width="52" height="64" rx="8" fill="#48246A" />
      <rect x="38" y="16" width="8" height="64" rx="2" fill="#371A53" />
      <rect x="34" y="72" width="52" height="6" rx="2" fill="#F8F3F0" />
      <path
        d="M49 48L53 36L60 43L67 36L71 48H49Z"
        fill="#D9A441"
      />
      <rect x="49" y="50" width="22" height="4" rx="2" fill="#D9A441" />
      <circle cx="88" cy="24" r="3" fill="#D9A441" />
    </svg>
  );
}

export function CategoryKomikArt() {
  return (
    <svg viewBox="0 0 120 96" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-20 h-16">
      <circle cx="60" cy="48" r="40" fill="#B99BCB" fillOpacity="0.26" />
      <g transform="rotate(-8 46 46)">
        <rect x="24" y="18" width="44" height="58" rx="6" fill="#FFFFFF" stroke="#48246A" strokeWidth="2.5" />
        <rect x="29" y="23" width="34" height="22" rx="3" fill="#E9DDF2" />
        <rect x="29" y="49" width="15" height="21" rx="3" fill="#FBE7BD" />
        <rect x="48" y="49" width="15" height="21" rx="3" fill="#B99BCB" />
      </g>
      <g transform="rotate(8 74 50)">
        <rect x="52" y="20" width="44" height="58" rx="6" fill="#FFFFFF" stroke="#48246A" strokeWidth="2.5" />
        <rect x="57" y="25" width="34" height="24" rx="3" fill="#48246A" />
        <circle cx="74" cy="37" r="7" fill="#D9A441" />
        <rect x="57" y="53" width="34" height="19" rx="3" fill="#F3EBF8" />
      </g>
    </svg>
  );
}
