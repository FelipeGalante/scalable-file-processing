describe('LocalStack integration - phase3/02 athena environment', () => {
  it('reports Athena service as available', async () => {
    const endpoint = process.env.LOCAL_AWS_ENDPOINT || 'http://localhost:4566';
    const response = await fetch(`${endpoint}/_localstack/health`);
    expect(response.ok).toBe(true);
    const health = (await response.json()) as any;
    expect(['available', 'running']).toContain(health.services?.athena);
  });
});
