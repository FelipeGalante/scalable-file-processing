import { handler } from "../../src/processor";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { mockClient } from "aws-sdk-client-mock";
import { S3Event } from "aws-lambda";
import { Readable } from "stream";

const s3Mock = mockClient(S3Client);

describe("Phase 1: Kilobyte-Megabyte-Scale Processor", () => {
  beforeEach(() => {
    s3Mock.reset();
  });

  it("should process an S3 file and calculate the correct average using BigInt", async () => {
    // 1. Create a mock S3 event
    const mockEvent: S3Event = {
      Records: [
        {
          s3: {
            bucket: { name: "test-bucket" },
            object: { key: "test-file.txt" },
          },
        } as any,
      ],
    };

    // 2. Create a readable stream with test data (4-digit numbers)
    const mockData = Buffer.from("1000\n2000\n3000\n4000\n");
    const stream = new Readable({
      read() {
        this.push(mockData);
        this.push(null); // End of stream
      },
    });

    // 3. Mock the S3 getObject response
    s3Mock.on(GetObjectCommand).resolves({
      Body: stream as any,
    });

    // 4. Capture console.log to verify the output
    const consoleSpy = jest.spyOn(console, "log").mockImplementation();

    // 5. Execute the handler
    await handler(mockEvent);

    // 6. Assertions
    // Total Sum = 10000, Count = 4, Avg = 2500
    expect(s3Mock.calls()).toHaveLength(1);
    expect(consoleSpy).toHaveBeenCalledWith("--- PROCESSING COMPLETE ---");
    expect(consoleSpy).toHaveBeenCalledWith("Total Rows Processed: 4");
    expect(consoleSpy).toHaveBeenCalledWith("Total Sum: 10000");
    expect(consoleSpy).toHaveBeenCalledWith("Calculated Average: 2500");

    consoleSpy.mockRestore();
  });

  it("should handle empty files gracefully", async () => {
    const mockEvent: S3Event = {
      Records: [
        {
          s3: {
            bucket: { name: "test-bucket" },
            object: { key: "empty-file.txt" },
          },
        } as any,
      ],
    };

    const stream = new Readable({
      read() {
        this.push(Buffer.from(""));
        this.push(null);
      },
    });

    s3Mock.on(GetObjectCommand).resolves({
      Body: stream as any,
    });

    const consoleSpy = jest.spyOn(console, "log").mockImplementation();

    await handler(mockEvent);

    expect(consoleSpy).toHaveBeenCalledWith(
      "File s3://test-bucket/empty-file.txt contained no valid numbers.",
    );

    consoleSpy.mockRestore();
  });
});
