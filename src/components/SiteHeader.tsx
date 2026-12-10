import Link from 'next/link'
import PwaRegister from './pwa/PwaRegister'

const LIENS = [
  { href: '/', label: 'Carte' },
  { href: '/vehicle', label: 'Véhicules' },
  { href: '/weapon', label: 'Armes' },
  { href: '/radio', label: 'Radio' },
  { href: '/sources', label: 'Sources' },
]

export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 h-14 shrink-0 border-b border-white/10 bg-[#0b1220]/90 backdrop-blur">
      <div className="flex h-full items-center justify-between gap-4 px-4">
        <Link href="/" className="shrink-0 text-lg font-semibold tracking-wide">
          GTA<span className="text-orange-400">MAP</span>
        </Link>
        <nav className="flex items-center gap-3 text-sm text-white/60 sm:gap-4">
          {LIENS.map((lien) => (
            <Link
              key={lien.href}
              href={lien.href}
              className="text-xs transition-colors hover:text-white sm:text-sm"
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
