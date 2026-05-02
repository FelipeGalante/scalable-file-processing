export const getAwsClientConfig = () => {
  const endpoint = process.env.LOCAL_AWS_ENDPOINT;
  if (!endpoint) return {};
  return {
    region: process.env.AWS_REGION || 'us-east-1',
    endpoint,
    credentials: {
      accessKeyId: process.env.AWS_ACCESS_KEY_ID || 'test',
      secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || 'test',
    },
  };
};

export const getS3ClientConfig = () => ({
  ...getAwsClientConfig(),
  forcePathStyle: true,
});
