import { ingestAllDiscoveredArtifacts, ingestFromArtifactPath } from "./metrics.js";

const artifactPath = process.argv[2];

try {
  if (artifactPath) {
    const runId = ingestFromArtifactPath(artifactPath);
    console.log(`Ingested ${runId} from ${artifactPath}`);
  } else {
    const runIds = ingestAllDiscoveredArtifacts();
    console.log(`Ingested ${runIds.length} run artifact(s).`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
}
