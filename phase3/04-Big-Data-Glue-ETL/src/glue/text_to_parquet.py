import sys
from awsglue.utils import getResolvedOptions
from pyspark.context import SparkContext
from awsglue.context import GlueContext
from awsglue.job import Job
from pyspark.sql.types import StructType, StructField, LongType

# 1. Capture arguments passed to the job when triggered
args = getResolvedOptions(sys.argv, [
    'JOB_NAME',
    'SOURCE_BUCKET',
    'SOURCE_KEY',
    'DEST_BUCKET'
])

# 2. Initialize the Spark and Glue Contexts
sc = SparkContext()
glueContext = GlueContext(sc)
spark = glueContext.spark_session
job = Job(glueContext)
job.init(args['JOB_NAME'], args)

# Construct the full S3 URIs
source_path = f"s3://{args['SOURCE_BUCKET']}/{args['SOURCE_KEY']}"
dest_path = f"s3://{args['DEST_BUCKET']}/data/"

# 3. Define the schema (Our 4-digit numbers will be mapped to a Long/BigInt type)
schema = StructType([
    StructField("value", LongType(), True)
])

print(f"Reading massive text file from: {source_path}")

# 4. Read the text file. 
# Spark natively parallelizes the reading of large, uncompressed text files.
df = spark.read.csv(source_path, schema=schema, header=False)

print(f"Writing distributed Parquet files to: {dest_path}")

# 5. Write to Parquet. 
# Spark will write multiple "part-xxxx.parquet" files in parallel, which is heavily 
# optimized for Athena to query later.
df.write.mode("append").parquet(dest_path)

job.commit()