import { useId, type ReactNode } from 'react'

// Small drawings for the services our pages name: AI assistants, payments, banks,
// authorities and other bookkeeping programs. Each is our own simple shape in the
// service's colour, never the company's logo and never a letter, in a square tile
// of the size the picture needs. Banks share one building, bookkeeping programs
// one ledger, each in its own colour.

type Spec = {
  /** Tile background (a colour or a CSS gradient). */
  bg: string
  /** Colour of the drawing. White when left out. */
  fg?: string
  /** A thin ring around light tiles so they stand off a white card. */
  ring?: boolean
  /** How much of the tile the drawing fills (0 to 1). */
  fill?: number
  /** The drawing, in a 24 by 24 box. `id` is unique per tile, for gradients. */
  draw: (fg: string, id: string, bg: string) => ReactNode
}

const ink = '#1a1410'
const grey = '#eceae6'

/** Round-ended strokes in the drawing's colour. */
const stroke = (c: string, w = 1.8) => ({ fill: 'none', stroke: c, strokeWidth: w, strokeLinecap: 'round', strokeLinejoin: 'round' }) as const

/** Points around a centre, for bursts and rosettes. */
const around = (n: number, f: (deg: number, i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f((360 / n) * i, i))

// ---------------------------------------------------------------------------
// Shared drawings
// ---------------------------------------------------------------------------

/** A bank: a roof over four columns on a step. */
const bankDraw = (c: string) => (
  <g {...stroke(c, 1.9)}>
    <path d="M3.6 9.1 12 4.2l8.4 4.9z" fill={c} />
    <path d="M6.3 11.9v5.2M10.1 11.9v5.2M13.9 11.9v5.2M17.7 11.9v5.2M3.6 19.8h16.8" />
  </g>
)

/** A bookkeeping program: a bound ledger with ruled lines. */
const ledgerDraw = (c: string) => (
  <g {...stroke(c, 1.8)}>
    <path d="M5.4 18.2V5.8a2.4 2.4 0 0 1 2.4-2.4h10.8v13.2H7.8a2.4 2.4 0 0 0 0 4.8h10.8" />
    <path d="M9.4 7.6h5.4M9.4 10.8h5.4" />
  </g>
)

/** A copilot: a pilot's cap over a pair of goggles. */
const gogglesDraw = (c: string) => (
  <g {...stroke(c, 1.7)}>
    <path d="M4.6 10.4a7.4 7.4 0 0 1 14.8 0" />
    <rect x="3.4" y="10.6" width="7.4" height="6.6" rx="3.1" />
    <rect x="13.2" y="10.6" width="7.4" height="6.6" rx="3.1" />
    <path d="M10.8 13.6h2.4" />
  </g>
)

/** A page with a folded corner, the start of several drawings. */
const page = 'M14 3.2H7.4a2 2 0 0 0-2 2v13.6a2 2 0 0 0 2 2h9.2a2 2 0 0 0 2-2V7.8zM14 3.2v4.6h4.6'

const envelopeDraw = (c: string) => (
  <g {...stroke(c, 1.8)}>
    <rect x="3" y="5.6" width="18" height="12.8" rx="2.2" />
    <path d="m3.9 6.9 8.1 5.9 8.1-5.9" />
  </g>
)

const terminalDraw = (c: string) => (
  <g {...stroke(c, 2.1)}>
    <path d="m5.6 7.2 4.8 4.8-4.8 4.8" />
    <path d="M12.6 17h5.8" />
  </g>
)

const bank = (bg: string, fg?: string): Spec => ({ bg, fg, fill: 0.66, draw: bankDraw })
const ledger = (bg: string, fg?: string): Spec => ({ bg, fg, fill: 0.66, draw: ledgerDraw })
const goggles = (bg: string): Spec => ({ bg, fill: 0.7, draw: gogglesDraw })

// ---------------------------------------------------------------------------
// Every service
// ---------------------------------------------------------------------------

const SPECS = {
  // AI assistants -----------------------------------------------------------

  // A sunburst of uneven rays on orange.
  claude: {
    bg: '#d97757',
    fill: 0.8,
    draw: () => (
      <g {...stroke('#fdf6ef', 2.1)}>
        {around(12, (deg, i) => {
          const r = (deg * Math.PI) / 180
          const outer = i % 2 ? 8.4 : 10
          return <path key={deg} d={`M${12 + 2.2 * Math.cos(r)} ${12 + 2.2 * Math.sin(r)}L${12 + outer * Math.cos(r)} ${12 + outer * Math.sin(r)}`} />
        })}
      </g>
    ),
  },
  // Three rounded links woven into a six-petal rosette, white on green.
  chatgpt: {
    bg: '#10a37f',
    fill: 0.8,
    draw: (c) => (
      <g {...stroke(c, 1.6)}>
        {around(3, (deg) => (
          <rect key={deg} x="8" y="3.2" width="8" height="17.6" rx="4" transform={`rotate(${deg} 12 12)`} />
        ))}
      </g>
    ),
  },
  // A four-pointed spark that runs from blue to violet.
  gemini: {
    bg: '#fff',
    fill: 0.8,
    draw: (_, id) => (
      <>
        <defs>
          <linearGradient id={id} x1="3" y1="21" x2="21" y2="3" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#1c7df0" />
            <stop offset="0.55" stopColor="#6f74e6" />
            <stop offset="1" stopColor="#b26fd2" />
          </linearGradient>
        </defs>
        <path d="M12 1.5Q14.2 9.8 22.5 12 14.2 14.2 12 22.5 9.8 14.2 1.5 12 9.8 9.8 12 1.5z" fill={`url(#${id})`} />
      </>
    ),
  },
  // A terminal prompt on Claude's orange.
  claudeCode: { bg: '#c4623f', fill: 0.66, draw: terminalDraw },
  // Angle brackets around a slash, on blue-violet.
  codex: {
    bg: 'linear-gradient(160deg, #b1a7ff, #7a9dff 50%, #3941ff)',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 2)}>
        <path d="M7.8 7.4 3.4 12l4.4 4.6M16.2 7.4l4.4 4.6-4.4 4.6" />
        <path d="m13.5 5.6-3 12.8" />
      </g>
    ),
  },
  // A ringed planet, on black.
  grok: {
    bg: '#111111',
    fill: 0.76,
    draw: (c, _, bg) => (
      <g fill="none" strokeLinecap="round">
        <path d="M2.9 16.2A10 3.4-25 0 1 21.1 7.8" stroke={c} strokeWidth={1.5} />
        <circle cx="12" cy="12" r="4.4" fill={c} />
        <path d="M21.1 7.8A10 3.4-25 0 1 2.9 16.2" stroke={bg} strokeWidth={3.4} />
        <path d="M21.1 7.8A10 3.4-25 0 1 2.9 16.2" stroke={c} strokeWidth={1.5} />
      </g>
    ),
  },
  // A mouse pointer.
  cursor: {
    bg: '#16140f',
    fill: 0.64,
    draw: (c) => <path d="M6.4 3.4v15.4l4-3.8 2.8 6 2.6-1.2-2.8-5.9h5.6z" fill={c} stroke={c} strokeWidth={1.2} strokeLinejoin="round" />,
  },
  githubCopilot: goggles('#24292f'),
  microsoftCopilot: goggles('linear-gradient(135deg, #1aa0e6, #7b6cf0 55%, #ef6a83)'),
  copilotStudio: goggles('#0f6cbd'),
  // A speech bubble on Mistral's bands of yellow, orange and red.
  leChat: {
    bg: 'linear-gradient(180deg, #ffcc00, #ff8a00 34%, #fa520f 67%, #e10500)',
    fill: 0.66,
    draw: (c) => (
      <path
        d="M5.2 4.8h13.6a2.2 2.2 0 0 1 2.2 2.2v8.4a2.2 2.2 0 0 1-2.2 2.2h-7.2L7 21v-3.4H5.2A2.2 2.2 0 0 1 3 15.4V7a2.2 2.2 0 0 1 2.2-2.2z"
        {...stroke(c, 1.8)}
      />
    ),
  },
  // A magnifying glass on teal.
  perplexity: {
    bg: '#20808d',
    fill: 0.64,
    draw: (c) => (
      <g {...stroke(c, 2.1)}>
        <circle cx="10.5" cy="10.5" r="6.2" />
        <path d="m15.2 15.2 5.2 5.2" />
      </g>
    ),
  },
  // A text message with three dots, on night blue.
  poke: {
    bg: '#21466e',
    fill: 0.68,
    draw: (c) => (
      <g>
        <path d="M12 4.2c4.9 0 8.8 3.2 8.8 7.2s-3.9 7.2-8.8 7.2c-1 0-2-.1-2.9-.4L4.6 20l1-3.6C4 15.1 3.2 13.3 3.2 11.4c0-4 3.9-7.2 8.8-7.2z" {...stroke(c, 1.8)} />
        <path d="M8.4 11.5h.01M12 11.5h.01M15.6 11.5h.01" {...stroke(c, 2.6)} />
      </g>
    ),
  },
  // An endless loop, white on Meta's blue.
  muse: {
    bg: '#0866ff',
    fill: 0.82,
    draw: (c) => (
      <path
        d="M12 12c-1.7-2.7-3.1-4-4.6-4C5.6 8 4.3 9.8 4.3 12s1.3 4 3.1 4c1.5 0 2.9-1.3 4.6-4zm0 0c1.7 2.7 3.1 4 4.6 4 1.8 0 3.1-1.8 3.1-4s-1.3-4-3.1-4c-1.5 0-2.9 1.3-4.6 4z"
        {...stroke(c, 1.9)}
      />
    ),
  },
  // Three dots in a row, white on black.
  dots: {
    bg: '#0d0d0d',
    fill: 0.8,
    draw: (c) => (
      <g fill={c}>
        <circle cx="6.2" cy="12" r="2.1" />
        <circle cx="12" cy="12" r="2.1" />
        <circle cx="17.8" cy="12" r="2.1" />
      </g>
    ),
  },
  // An open hand.
  manus: {
    bg: '#2b2b2b',
    fill: 0.7,
    draw: (c) => (
      <path
        d="M8.2 12.6V6.2a1.4 1.4 0 0 1 2.8 0v5M11 11.2V4.6a1.4 1.4 0 0 1 2.8 0v6.6M13.8 11.2V6a1.4 1.4 0 0 1 2.8 0v7.4c0 4.4-2.4 7.2-5.9 7.2-2.4 0-3.9-1.1-5-3.1l-2.4-4.3a1.3 1.3 0 0 1 2.2-1.4l2.5 2.8"
        {...stroke(c, 1.6)}
      />
    ),
  },
  // An open grabbing claw on its cable.
  openclaw: {
    bg: '#cf3a36',
    fill: 0.78,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M12 2.8v5.4" />
        <circle cx="12" cy="9.8" r="1.7" fill={c} />
        <path d="M10.6 10.8c-3.2 1-4.6 3.8-3.8 7.8l2.2-1M13.4 10.8c3.2 1 4.6 3.8 3.8 7.8l-2.2-1" />
      </g>
    ),
  },
  // A quill feather, for the messenger Hermes.
  hermes: {
    bg: '#1c1b22',
    fill: 0.74,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <path d="M19.4 4.6c-6.4.1-11.3 4.5-11.7 11.7 7.2-.3 11.6-5.1 11.7-11.7z" />
        <path d="M15.6 8.4 4.8 19.2" />
      </g>
    ),
  },
  // Three stacked blocks of memory.
  letta: {
    bg: '#2f3a33',
    fill: 0.7,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <rect x="5.2" y="4.9" width="13.6" height="3.3" rx="1.1" />
        <rect x="5.2" y="10.35" width="13.6" height="3.3" rx="1.1" />
        <rect x="5.2" y="15.8" width="13.6" height="3.3" rx="1.1" />
      </g>
    ),
  },
  // One node that branches to two.
  n8n: {
    bg: '#ea4b71',
    fill: 0.74,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <circle cx="4.8" cy="12" r="2.3" />
        <circle cx="19.2" cy="6.6" r="2.3" />
        <circle cx="19.2" cy="17.4" r="2.3" />
        <path d="M7.1 12h3.1c1.7 0 2.4-.9 3.1-2.5.7-1.7 1.6-2.9 3.6-2.9M10.2 12c1.7 0 2.4.9 3.1 2.5.7 1.7 1.6 2.9 3.6 2.9" />
      </g>
    ),
  },
  // Two steps joined by a link, on violet.
  make: {
    bg: '#6d00cc',
    fill: 0.72,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <circle cx="6" cy="16.4" r="2.6" />
        <circle cx="18" cy="7.6" r="2.6" />
        <path d="M8.6 16.4h1.6a2.6 2.6 0 0 0 2.6-2.6v-3.6a2.6 2.6 0 0 1 2.6-2.6h0" />
      </g>
    ),
  },
  // A small robot: your own agent.
  agent: {
    bg: ink,
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <rect x="4.6" y="8" width="14.8" height="11.6" rx="3.4" />
        <path d="M12 8V5" />
        <circle cx="12" cy="4" r="1.2" fill={c} stroke="none" />
        <path d="M9.3 13.2v1.4M14.7 13.2v1.4" strokeWidth={2.4} />
      </g>
    ),
  },

  // Banks --------------------------------------------------------------------

  bank: bank('#0f3d2e'),
  seb: bank('#3c9a3c'),
  lunar: bank('#00b83a'),
  swedbank: bank('#ee7023'),
  handelsbanken: bank('#00578a'),
  nordea: bank('#0000a0'),
  lansforsakringar: bank('#005aa0'),
  svea: bank('#003058'),
  danske: bank('#003755'),
  revolut: bank('#191c1f'),
  wise: bank('#9fe870', '#163300'),
  northmill: bank('#8858c8'),
  sparbanken: bank('#c8102e'),

  // Payments and sales ----------------------------------------------------------

  // A card with a stripe across it.
  stripe: {
    bg: '#635bff',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <rect x="2.8" y="5.6" width="18.4" height="12.8" rx="2.4" />
        <path d="M2.8 9.8h18.4" strokeWidth={2.4} />
        <path d="M6.4 14.6h4" />
      </g>
    ),
  },
  // A company's cards: one with its chip in front of another.
  mynt: {
    bg: '#1c1c1e',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M7.2 4.2h11.8a2.2 2.2 0 0 1 2.2 2.2v8.4" />
        <rect x="2.8" y="8" width="15.4" height="11.2" rx="2.2" />
        <rect x="5.6" y="11.2" width="4" height="3.2" rx="0.8" />
      </g>
    ),
  },
  // A shopping bag.
  shopify: {
    bg: '#95bf47',
    fill: 0.66,
    draw: (c) => (
      <g {...stroke(c, 1.9)}>
        <path d="M5 8.2h14l-1.1 12.2H6.1z" />
        <path d="M9 10.4V6.8a3 3 0 0 1 6 0v3.6" />
      </g>
    ),
  },
  // A shopping cart.
  woocommerce: {
    bg: '#873eff',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M2.8 4.6h2.6l2.3 10.4h10.5l2.1-7.2H6.2" />
        <circle cx="9.4" cy="19" r="1.4" fill={c} stroke="none" />
        <circle cx="16.8" cy="19" r="1.4" fill={c} stroke="none" />
      </g>
    ),
  },
  // A card reader with a card in it.
  zettle: {
    bg: '#14214f',
    fill: 0.7,
    draw: (c, _, bg) => (
      <g {...stroke(c, 1.7)}>
        <rect x="8" y="2.6" width="8" height="8" rx="1" fill={bg} />
        <path d="M10.4 5.2h3.2" />
        <rect x="5.2" y="7.8" width="13.6" height="13.6" rx="2.6" fill={bg} />
        <path d="M9 12.6h.01M12 12.6h.01M15 12.6h.01M9 15.4h.01M12 15.4h.01M15 15.4h.01M9 18.2h.01M12 18.2h.01M15 18.2h.01" strokeWidth={2} />
      </g>
    ),
  },
  // A wallet.
  paypal: {
    bg: '#003087',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M17.6 7V5.6a1.6 1.6 0 0 0-1.6-1.6H5.6A2.6 2.6 0 0 0 3 6.6" />
        <rect x="3" y="7" width="18" height="12.8" rx="2.4" />
        <path d="M16.6 13.4h.01" strokeWidth={2.6} />
      </g>
    ),
  },

  // Documents and post -----------------------------------------------------------

  email: { bg: grey, fg: ink, fill: 0.68, draw: envelopeDraw },
  gmail: { bg: '#ea4335', fill: 0.68, draw: envelopeDraw },
  // A speech bubble.
  whatsapp: {
    bg: '#25d366',
    fill: 0.7,
    draw: (c) => <path d="M4.6 19.4 5.7 15.6A8.1 8.1 0 1 1 8.9 18.5z" {...stroke(c, 1.9)} />,
  },
  // An e-invoice: a page that goes out.
  peppol: {
    bg: '#1d4f91',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <path d={page} />
        <path d="M8.8 14.4h6.4M12.8 12l2.4 2.4-2.4 2.4" />
      </g>
    ),
  },
  // A letterbox with its flag up.
  kivra: {
    bg: '#70c42a',
    fill: 0.72,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M3.2 20.4v-6.6a5 5 0 0 1 5-5h7.6a5 5 0 0 1 5 5v6.6z" />
        <path d="M8.2 8.8a5 5 0 0 1 5 5v6.6" />
        <path d="M16.4 13.6V3.4" />
        <path d="M16.4 3.4h3.6v3.2h-3.6z" fill={c} />
      </g>
    ),
  },
  // An inbox tray.
  billo: {
    bg: '#ec0d79',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M3 13.4h4.8l1.6 2.6h5.2l1.6-2.6H21" />
        <path d="M6.2 5h11.6L21 13.4v4.4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4.4z" />
      </g>
    ),
  },

  // Authorities ---------------------------------------------------------------

  // A crown: the state.
  skatteverket: {
    bg: '#1d4a8c',
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.6)}>
        <path d="M4.6 16.4 3.4 7.6l4.8 3.8L12 5l3.8 6.4 4.8-3.8-1.2 8.8z" fill={c} />
        <path d="M4.8 19.6h14.4" strokeWidth={1.9} />
      </g>
    ),
  },
  // A registration certificate with a seal, in blue and yellow.
  bolagsverket: {
    bg: '#0a66b0',
    fg: '#f8d000',
    fill: 0.68,
    draw: (c, _, bg) => (
      <g {...stroke(c, 1.7)}>
        <rect x="4" y="3" width="13" height="17.4" rx="2" />
        <path d="M7.4 7.4h6.2M7.4 10.6h6.2" />
        <circle cx="16.6" cy="16" r="3.4" fill={bg} />
        <circle cx="16.6" cy="16" r="1.2" fill={c} stroke="none" />
      </g>
    ),
  },
  // An ID card.
  bankid: {
    bg: '#193e4f',
    fill: 0.7,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <rect x="2.6" y="5.2" width="18.8" height="13.6" rx="2.4" />
        <circle cx="8.4" cy="10.4" r="2" />
        <path d="M5.4 15.6a3.2 3.2 0 0 1 6 0M14.2 10h4.2M14.2 13.6h3" />
      </g>
    ),
  },
  // A bar chart: statistics.
  scb: {
    bg: '#1e3a5f',
    fill: 0.62,
    draw: (c) => <path d="M5.4 19.6v-5.4M10 19.6V9.4M14.6 19.6v-7.6M19.2 19.6V4.6" {...stroke(c, 2.8)} />,
  },

  // Backup ----------------------------------------------------------------------

  // A cloud with an arrow up.
  googleDrive: {
    bg: '#1fa463',
    fill: 0.7,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M7.2 18.6a4.4 4.4 0 0 1-.6-8.7 5.8 5.8 0 0 1 11.2-1.1 4.6 4.6 0 0 1-.6 9.8z" />
        <path d="M12 16.2v-5M9.8 13.2 12 11l2.2 2.2" />
      </g>
    ),
  },
  // An open box.
  dropbox: {
    bg: '#0061ff',
    fill: 0.72,
    draw: (c) => (
      <g {...stroke(c, 1.6)}>
        <path d="M4.6 10.2v7l7.4 3.6 7.4-3.6v-7" />
        <path d="M4.6 10.2 12 13.6l7.4-3.4M12 13.6v7.2" />
        <path d="M4.6 10.2 2.6 7l7.6-3.4 1.8 3M19.4 10.2l2-3.2-7.6-3.4-1.8 3" />
      </g>
    ),
  },

  // Bookkeeping programs and files --------------------------------------------------

  fortnox: ledger('#0b3d2e'),
  visma: ledger('#e3000f'),
  bokio: ledger('#1f9d6f'),
  bjornLunden: ledger('#004b87'),
  briox: ledger('#ff6b00'),
  spiris: ledger('#7a2e8f'),
  // A file that comes out: SIE4.
  sie: {
    bg: grey,
    fg: ink,
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <path d={page} />
        <path d="M12 10.6v6M9.6 14.2l2.4 2.4 2.4-2.4" />
      </g>
    ),
  },

  // A calendar page: the deadlines, subscribed to in one's own calendar.
  calendar: {
    bg: grey,
    fg: ink,
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <rect x="4.5" y="6" width="15" height="13.5" rx="2" />
        <path d="M4.5 10.2h15M8.6 4v3.6M15.4 4v3.6M8.6 14.2h2M13.4 14.2h2" />
      </g>
    ),
  },

  // Ways to connect, for the assistants page -----------------------------------------

  terminal: { bg: grey, fg: ink, fill: 0.66, draw: terminalDraw },
  // A terminal window: more coding agents.
  codeWindow: {
    bg: grey,
    fg: ink,
    fill: 0.7,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <rect x="2.8" y="4.4" width="18.4" height="15.2" rx="2.4" />
        <path d="m7 9.8 2.6 2.4L7 14.6M11.8 14.8h4.6" />
      </g>
    ),
  },
  // Three linked points: an event goes out.
  webhook: {
    bg: grey,
    fg: ink,
    fill: 0.7,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <circle cx="12" cy="6.2" r="2.3" />
        <circle cx="6" cy="17" r="2.3" />
        <circle cx="18" cy="17" r="2.3" />
        <path d="M10.9 8.2 7.2 15M13.1 8.2l3.7 6.8M8.3 17h7.4" />
      </g>
    ),
  },
  // A package: the SDKs.
  sdk: {
    bg: grey,
    fg: ink,
    fill: 0.7,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <path d="M12 3.2 19.8 7.6v8.8L12 20.8l-7.8-4.4V7.6z" />
        <path d="M4.2 7.6 12 12l7.8-4.4M12 12v8.8" />
      </g>
    ),
  },
  // Curly braces: your own code.
  code: {
    bg: grey,
    fg: ink,
    fill: 0.68,
    draw: (c) => (
      <path
        d="M9 4.4h-.8a2 2 0 0 0-2 2v3.2A2.3 2.3 0 0 1 3.9 12a2.3 2.3 0 0 1 2.3 2.4v3.2a2 2 0 0 0 2 2H9M15 4.4h.8a2 2 0 0 1 2 2v3.2a2.3 2.3 0 0 0 2.3 2.4 2.3 2.3 0 0 0-2.3 2.4v3.2a2 2 0 0 1-2 2H15"
        {...stroke(c, 1.8)}
      />
    ),
  },
  // An app window.
  app: {
    bg: grey,
    fg: ink,
    fill: 0.7,
    draw: (c) => (
      <g {...stroke(c, 1.7)}>
        <rect x="3" y="4.4" width="18" height="15.2" rx="2.4" />
        <path d="M3 8.8h18" />
        <path d="M6 6.6h.01M8.4 6.6h.01" strokeWidth={1.6} />
      </g>
    ),
  },
  // A plug: MCP.
  mcp: {
    bg: grey,
    fg: ink,
    fill: 0.68,
    draw: (c) => (
      <g {...stroke(c, 1.8)}>
        <path d="M9 3.4v4M15 3.4v4" />
        <path d="M6.4 7.4h11.2v3.2a5.6 5.6 0 0 1-11.2 0z" />
        <path d="M12 16.2v4.4" />
      </g>
    ),
  },
  mail: { bg: grey, fg: ink, fill: 0.68, draw: envelopeDraw },
} satisfies Record<string, Spec>

export type GlyphName = keyof typeof SPECS

/** The glyph for a service named on our pages, by its name as written there. */
export const GLYPH_BY_NAME = {
  Claude: 'claude',
  ChatGPT: 'chatgpt',
  Gemini: 'gemini',
  'Claude Code': 'claudeCode',
  Codex: 'codex',
  Grok: 'grok',
  Cursor: 'cursor',
  'GitHub Copilot': 'githubCopilot',
  'Microsoft 365 Copilot': 'microsoftCopilot',
  'Copilot Studio': 'copilotStudio',
  'Le Chat': 'leChat',
  Perplexity: 'perplexity',
  Poke: 'poke',
  Muse: 'muse',
  dots: 'dots',
  Manus: 'manus',
  OpenClaw: 'openclaw',
  'Hermes Agent': 'hermes',
  Letta: 'letta',
  n8n: 'n8n',
  Make: 'make',
  'Er egen agent': 'agent',
  'Er bank': 'bank',
  Banken: 'bank',
  SEB: 'seb',
  Lunar: 'lunar',
  Swedbank: 'swedbank',
  Handelsbanken: 'handelsbanken',
  Nordea: 'nordea',
  Länsförsäkringar: 'lansforsakringar',
  'Svea Bank': 'svea',
  'Danske Bank': 'danske',
  Revolut: 'revolut',
  Wise: 'wise',
  Northmill: 'northmill',
  Sparbankerna: 'sparbanken',
  Sparbanken: 'sparbanken',
  Stripe: 'stripe',
  Shopify: 'shopify',
  WooCommerce: 'woocommerce',
  Zettle: 'zettle',
  PayPal: 'paypal',
  Mynt: 'mynt',
  'E-post': 'email',
  Gmail: 'gmail',
  WhatsApp: 'whatsapp',
  Peppol: 'peppol',
  Kivra: 'kivra',
  Billo: 'billo',
  Skatteverket: 'skatteverket',
  Bolagsverket: 'bolagsverket',
  BankID: 'bankid',
  SCB: 'scb',
  'Google Drive': 'googleDrive',
  Dropbox: 'dropbox',
  Fortnox: 'fortnox',
  Visma: 'visma',
  Bokio: 'bokio',
  'Björn Lundén': 'bjornLunden',
  Briox: 'briox',
  Spiris: 'spiris',
  'Spiris (Visma)': 'spiris',
  'Er kalender': 'calendar',
  SIE4: 'sie',
} as const satisfies Record<string, GlyphName>

export type ServiceName = keyof typeof GLYPH_BY_NAME

/** A square tile with a service's glyph. `radius` defaults to a quarter of the size.
 *  The drawing is sized in per cent of the tile. With `size={null}` the tile takes its
 *  size and corners from `className`, so a stylesheet may resize it. */
export function Glyph({ name, size = 28, radius, className = '' }: { name: GlyphName; size?: number | null; radius?: number; className?: string }) {
  const id = useId().replace(/:/g, '')
  const s: Spec = SPECS[name]
  const fg = s.fg ?? '#fff'
  return (
    <span
      aria-hidden
      className={`grid flex-none place-items-center overflow-hidden ${className}`}
      style={{
        width: size ?? undefined,
        height: size ?? undefined,
        borderRadius: radius ?? (size == null ? undefined : Math.round(size / 4)),
        background: s.bg,
        boxShadow: s.ring ? 'inset 0 0 0 1px rgb(26 20 16 / 0.1)' : undefined,
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden style={{ width: `${Math.round((s.fill ?? 0.62) * 100)}%`, height: 'auto' }}>
        {s.draw(fg, `g${id}`, s.bg)}
      </svg>
    </span>
  )
}
