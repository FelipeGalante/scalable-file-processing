import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getS3ClientConfig } from './awsClientConfig';

const s3 = new S3Client(getS3ClientConfig());

interface MapperInput {
  bucket: string;
  key: string;
  startByte: number;
  endByte: number;
  residual: string;
}

export const handler = async (event: MapperInput) => {
  let { bucket, key, startByte, endByte, residual } = event;

  // Rule B: Read slightly past the endByte to guarantee we capture the final newline.
  const fetchEndByte = endByte + 100;

  // Rule A: If not at the start of the file, fetch 1 byte before our startByte
  const fetchStartByte = startByte > 0 ? startByte - 1 : 0;

  const getRes = await s3.send(new GetObjectCommand({
    Bucket: bucket,
    Key: key,
    Range: `bytes=${fetchStartByte}-${fetchEndByte}`
  }));

  const rawBuffer = await getRes.Body?.transformToByteArray();
  if (!rawBuffer) return { sum: '0', count: '0' };

  let rawText = new TextDecoder().decode(rawBuffer);

  // Apply Rule A Logic
  if (startByte > 0) {
    if (rawText[0] === '\n') {
      rawText = rawText.substring(1);
    } else {
      const firstNewlineIdx = rawText.indexOf('\n');
      if (firstNewlineIdx !== -1) {
        rawText = rawText.substring(firstNewlineIdx + 1);
      } else {
        rawText = ''; 
      }
    }
  }

  // Apply Rule B Logic
  const boundaryLength = (endByte - fetchStartByte) + 1;
  const indexAfterBoundary = rawText.indexOf('\n', boundaryLength);

  if (indexAfterBoundary !== -1) {
    // Keep everything up to the first newline AFTER our official end boundary
    rawText = rawText.substring(0, indexAfterBoundary + 1);
  } else if (rawText.length > boundaryLength) {
    // If we hit the end of the file and there are no more newlines,
    // we just take the whole thing. BUT, if we grabbed extra buffer
    // and DID NOT find a newline, we should still discard the extra
    // buffer because it means the NEXT chunk (if there is one) will read it.
    // However, the standard behavior for Hadoop splits is to keep reading until a newline.
    // Since we didn't find one, we keep the buffer.
  }

  // A chunk should end with a newline so the `split('\n')` creates a clean array
  // If we grabbed extra data and then cut it, it might still have trailing characters
  // that don't end in \n. We should actually discard anything after the LAST newline
  // in our sliced text to avoid picking up partial numbers.
  const lastNewlineIdx = rawText.lastIndexOf('\n');
  if (lastNewlineIdx !== -1) {
      rawText = rawText.substring(0, lastNewlineIdx);
  } else {
      rawText = '';
  }

  // Calculate local math
  const lines = (residual + rawText).split('\n');
  let chunkSum = 0n;
  let chunkCount = 0n;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed) {
      chunkSum += BigInt(trimmed);
      chunkCount += 1n;
    }
  }

  return { sum: chunkSum.toString(), count: chunkCount.toString() };
};
