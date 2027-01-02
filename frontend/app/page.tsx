import { readFile } from "node:fs/promises";
import path from "node:path";
import { NdaCreator } from "../components/NdaCreator";
import { parseStandardTerms } from "../lib/document";

// Prerendered, so the template is read once at build time.
export default async function Home() {
  const template = await readFile(
    path.join(process.cwd(), "..", "templates", "Mutual-NDA.md"),
    "utf8",
  );

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <header className="mb-8 max-w-2xl">
        <h1 className="text-3xl font-bold text-slate-900">Mutual NDA Creator</h1>
        <p className="mt-2 text-slate-700">
          Fill in the details, check the agreement as it updates, then download it
          as a PDF to sign. Your details stay in your browser.
        </p>
      </header>
      <NdaCreator standardTerms={parseStandardTerms(template)} />
    </main>
  );
}
