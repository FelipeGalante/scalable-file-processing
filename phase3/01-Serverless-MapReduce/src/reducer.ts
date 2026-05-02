import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getS3ClientConfig } from './awsClientConfig';

const s3Client = new S3Client(getS3ClientConfig());

// Payload supplied by the Distributed Map ResultWriter
interface MapResultManifest {
  ResultWriterDetails: {
    Bucket: string;
    Key: string; // The S3 key pointing to the manifest.json of all outputs
  };
}

// Expected structure of what the Mappers returned
interface MapperOutput {
  fileKey: string;
  sum: string;
  count: string;
}

export const handler = async (event: MapResultManifest) => {
  const manifestBucket = event.ResultWriterDetails.Bucket;
  const manifestKey = event.ResultWriterDetails.Key;

  console.log(`Starting Reduce phase using manifest: s3://${manifestBucket}/${manifestKey}`);

  try {
    // 1. Download the Manifest file
    const manifestResponse = await s3Client.send(new GetObjectCommand({
      Bucket: manifestBucket,
      Key: manifestKey,
    }));

    const manifestBody = await manifestResponse.Body?.transformToString();
    if (!manifestBody) throw new Error('Manifest is empty');

    // The manifest JSON contains an array of successful outputs from our Mappers
    const manifestData = JSON.parse(manifestBody);

    // Some result formats encapsulate the output. Ensure we are traversing safely.
    const outputs: MapperOutput[] = manifestData.map((res: any) => JSON.parse(res.Output));

    let globalSum = 0n;
    let globalCount = 0n;

    // 2. Aggregate the intermediate sums and counts
    for (const output of outputs) {
      globalSum += BigInt(output.sum);
      globalCount += BigInt(output.count);
    }

    // 3. Calculate Global Average
    const globalAverage = globalCount > 0n ? globalSum / globalCount : 0n;

    console.log('--- MAP REDUCE COMPLETE ---');
    console.log(`Total Files Processed: ${outputs.length}`);
    console.log(`Global Sum: ${globalSum.toString()}`);
    console.log(`Global Count: ${globalCount.toString()}`);
    console.log(`Global Average: ${globalAverage.toString()}`);

    return {
      globalAverage: globalAverage.toString(),
      totalFiles: outputs.length,
    };

  } catch (error) {
    console.error('Error reducing map results:', error);
    throw error;
  }
};
