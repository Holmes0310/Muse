import { AuroraBackground } from "@/components/assistant/AuroraBackground";
import { MuseShell } from "@/components/muse/MuseShell";

export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view } = await searchParams;
  return (
    <>
      <AuroraBackground />
      <MuseShell initialWorkspace={view === 'library' ? 'library' : 'conversation'} />
    </>
  );
}
