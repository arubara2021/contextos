import { formatMs } from "../../utils/format";
import type { IngestionJobResult } from "../../types";

interface ExtractionSummaryProps {
  result: IngestionJobResult | null;
}

export function ExtractionSummary({ result }: ExtractionSummaryProps) {
  if (!result) return null;

  const tiles = [
    { label: "concepts", value: String(result.conceptsExtracted) },
    { label: "new memories", value: String(result.newBuckets) },
    { label: "merged", value: String(result.mergedBuckets) },
    { label: "embeddings", value: String(result.embeddingsGenerated) },
    { label: "duration", value: formatMs(result.durationMs) },
  ];

  return (
    <div className="mt-3 rounded-xl border border-moss/30 bg-moss/10 p-4">
      <p className="mb-3 font-mono text-[12px] font-medium  tracking-[0.01em] text-moss">
        Extraction complete
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-xl border border-line bg-coal px-3 py-2.5"
          >
            <p className="font-display text-lg font-semibold leading-none text-ember tabular-nums">
              {tile.value}
            </p>
            <p className="mt-1.5 font-mono text-[12px]  tracking-[0.01em] text-faint">
              {tile.label}
            </p>
          </div>
        ))}
      </div>
      {result.errors.length > 0 && (
        <div className="mt-3 space-y-1">
          {result.errors.map((errorMessage, index) => (
            <p key={index} className="text-[12px] text-flare">
              {errorMessage}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
