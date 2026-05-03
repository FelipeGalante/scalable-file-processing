import { handler as triggerQueryHandler } from '../../src/triggerQuery';

describe('LocalStack integration - phase1/02 triggerQuery', () => {
  it('submits an Athena query request to LocalStack', async () => {
    process.env.DATABASE_NAME = 'integration_db';
    process.env.TABLE_NAME = 'integration_table';
    process.env.RESULTS_BUCKET = `s3://${process.env.INTEGRATION_SEED_BUCKET || 'integration-seed-bucket'}/athena-results/`;

    await expect(
      triggerQueryHandler({
        Records: [
          {
            s3: {
              bucket: { name: process.env.INTEGRATION_SEED_BUCKET || 'integration-seed-bucket' },
              object: { key: 'fixtures/massive-input-5gb.ndjson' },
            },
          },
        ],
      } as any)
    ).resolves.toBeUndefined();
  });
});
