import Link from 'next/link'
import PwaRegister from './pwa/PwaRegister'

const LIENS = [
  { href: '/', label: 'Carte' },
  { href: '/vehicle', label: 'Véhicules' },
  { href: '/weapon', label: 'Armes' },
  { href: '/radio', label: 'Radio' },
  { href: '/mission', label: 'Missions' },
  { href: '/character', label: 'Personnages' },
  { href: '/region', label: 'Régions' },
  { href: '/news', label: 'Actus' },
  { href: '/faq', label: 'FAQ' },
  { href: '/sources', label: 'Sources' },
]

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-14 shrink-0 border-b border-white/10 bg-[#0b1220]/90 backdrop-blur">
      <div className="flex h-full items-center justify-between gap-4 px-4">
        <Link href="/" className="shrink-0 text-lg font-semibold tracking-wide">
          GTA<span className="text-orange-400">MAP</span>
        </Link>
        <nav className="flex items-center gap-3 overflow-x-auto text-sm text-white/60 [scrollbar-width:none] sm:gap-4 [&::-webkit-scrollbar]:hidden">
          {LIENS.map((lien) => (
            <Link
              key={lien.href}
              href={lien.href}
              className="shrink-0 text-xs transition-colors hover:text-white sm:text-sm"
            >
              {lien.label}
            </Link>
          ))}
          <PwaRegister />
        </nav>
      </div>
    </header>
  )
}
