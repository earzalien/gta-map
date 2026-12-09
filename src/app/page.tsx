import Link from "next/link";
import MapShell from "@/components/map/MapShell";
import PwaRegister from "@/components/pwa/PwaRegister";

export default function Home() {
  return (
    <>
      <header className="sticky top-0 z-40 h-14 shrink-0 border-b border-white/10 bg-[#0b1220]/90 backdrop-blur">
        <div className="flex h-full items-center justify-between gap-4 px-4">
          <Link href="/" className="text-lg font-semibold tracking-wide">
            GTA<span className="text-orange-400">MAP</span>
          </Link>
          <nav className="flex items-center gap-3 text-sm text-white/60">
            <span className="hidden text-xs text-white/35 sm:inline">
              Leonida · projet personnel
            </span>
            <PwaRegister />
            <Link href="/sources" className="text-xs text-white/50 hover:text-white">
              Sources
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <MapShell />
      </main>
    </>
  );
}
