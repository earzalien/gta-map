import SiteHeader from "@/components/SiteHeader";
import MapShell from "@/components/map/MapShell";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="flex flex-1 flex-col">
        <MapShell />
      </main>
    </>
  );
}
