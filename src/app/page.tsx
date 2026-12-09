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
            <a href="#sources" className="hidden hover:text-white sm:inline">
              Sources
            </a>
          </nav>
        </div>
      </header>

      <main className="flex flex-1 flex-col">
        <MapShell />

        <section id="sources" className="border-t border-white/10 px-4 py-6 text-xs text-white/50">
          <div className="mx-auto max-w-3xl space-y-2">
            <p>
              <strong className="text-white/70">Tuiles et données :</strong>{" "}
              <a
                href="https://map.gtadb.org"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-white"
              >
                gtadb.org
              </a>{" "}
              et ses contributeurs — licence{" "}
              <a
                href="https://creativecommons.org/licenses/by/4.0/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-white"
              >
                CC BY 4.0
              </a>
              . Les tuiles ont uniquement été réorganisées, les images sont inchangées.
            </p>
            <p>
              Grand Theft Auto VI, son univers et ses noms sont la propriété de Rockstar Games et
              Take-Two Interactive. Site de fans non officiel, sans affiliation.
            </p>
            <p>
              <strong className="text-white/70">Icônes :</strong> glyphes{" "}
              <a
                href="https://phosphoricons.com"
                target="_blank"
                rel="noopener noreferrer"
                className="underline underline-offset-2 hover:text-white"
              >
                Phosphor Icons
              </a>{" "}
              (MIT), composés avec les couleurs de chaque famille.
            </p>
            <p className="text-white/30">
              Tes marques « trouvé » et tes favoris sont enregistrés dans ce navigateur
              (localStorage) : aucun compte, aucune donnée envoyée.
            </p>
          </div>
        </section>
      </main>
    </>
  );
}
