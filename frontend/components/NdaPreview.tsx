import type { Block, Run } from "../lib/document";

export function NdaPreview({ blocks }: { blocks: Block[] }) {
  return (
    <article className="space-y-3 rounded-lg border border-slate-200 bg-white p-6 font-serif text-[15px] leading-relaxed text-slate-900 shadow-sm sm:p-10">
      {blocks.map((block, index) => (
        <BlockView key={index} block={block} />
      ))}
    </article>
  );
}

function BlockView({ block }: { block: Block }) {
  switch (block.kind) {
    case "title":
      return <h2 className="text-2xl font-bold">{block.text}</h2>;
    case "heading":
      return <h3 className="pt-3 text-lg font-bold">{block.text}</h3>;
    case "paragraph":
      return (
        <p className="break-words whitespace-pre-line">
          <Runs runs={block.runs} />
        </p>
      );
    case "checkbox":
      return (
        <p className="flex gap-2">
          <span role="img" aria-label={block.checked ? "Selected" : "Not selected"}>
            {block.checked ? "☑" : "☐"}
          </span>
          <span className={block.checked ? undefined : "text-slate-500"}>
            <Runs runs={block.runs} />
          </span>
        </p>
      );
    case "signatures":
      return (
        <table className="w-full table-fixed border-collapse text-left text-sm [&_td]:border [&_td]:border-slate-400 [&_td]:p-2 [&_th]:border [&_th]:border-slate-400 [&_th]:p-2">
          <thead>
            <tr>
              <td />
              <th scope="col">PARTY 1</th>
              <th scope="col">PARTY 2</th>
            </tr>
          </thead>
          <tbody>
            {block.rows.map((row) => (
              <tr key={row.label}>
                <th scope="row">{row.label}</th>
                {row.values.map((value, index) => (
                  <td key={index} className="break-words whitespace-pre-line">
                    <Runs runs={[value]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case "pageBreak":
      return <hr className="my-8 border-dashed border-slate-300" />;
  }
}

function Runs({ runs }: { runs: Run[] }) {
  return runs.map((run, index) => {
    if (run.missing) {
      return (
        <mark key={index} className="rounded bg-amber-100 px-1 text-amber-900">
          {run.text}
        </mark>
      );
    }
    return run.bold ? <strong key={index}>{run.text}</strong> : <span key={index}>{run.text}</span>;
  });
}
