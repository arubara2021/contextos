import { formatMs } from "../../utils/format";
import { Icon } from "../shared/Icon";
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
    <div className="arc-extract">
      <p className="arc-extract-head">
        <Icon name="check" size={13} />
        <span>Extraction complete</span>
      </p>
      <div className="arc-extract-grid">
        {tiles.map((tile) => (
          <div key={tile.label} className="arc-extract-tile">
            <p className="arc-extract-value">{tile.value}</p>
            <p className="arc-extract-label">{tile.label}</p>
          </div>
        ))}
      </div>
      {result.errors.length > 0 && (
        <div className="arc-extract-errors">
          {result.errors.map((errorMessage, index) => (
            <p key={index} className="arc-alert">
              {errorMessage}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
