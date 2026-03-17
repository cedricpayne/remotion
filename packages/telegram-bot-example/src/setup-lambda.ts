/**
 * One-time setup script to deploy your Remotion project to AWS Lambda.
 *
 * Run this once after configuring your AWS credentials:
 *   npx tsx src/setup-lambda.ts
 *
 * Or hit GET /setup/lambda from your phone browser after deploying to Railway.
 */

import { deploySite, deployFunction, getOrCreateBucket } from "@remotion/lambda";
import type { AwsRegion } from "@remotion/lambda-client";
import path from "path";

const REGION = (process.env.REMOTION_AWS_REGION || "us-east-1") as AwsRegion;

export async function setupLambda() {
  console.log("Setting up Remotion Lambda...");
  console.log(`Region: ${REGION}`);

  // 1. Ensure S3 bucket exists
  console.log("\n1/3 Creating S3 bucket...");
  const { bucketName } = await getOrCreateBucket({ region: REGION });
  console.log(`   Bucket: ${bucketName}`);

  // 2. Deploy the Remotion site (bundle + upload to S3)
  console.log("\n2/3 Deploying site...");
  const { serveUrl } = await deploySite({
    entryPoint: path.resolve(__dirname, "..", "src", "index.ts"),
    siteName: "telegram-bot",
    region: REGION,
  });
  console.log(`   Serve URL: ${serveUrl}`);

  // 3. Deploy the Lambda function
  console.log("\n3/3 Deploying Lambda function...");
  const { functionName, alreadyExisted } = await deployFunction({
    region: REGION,
    timeoutInSeconds: 240,
    memorySizeInMb: 2048,
    createCloudWatchLogGroup: true,
  });
  console.log(
    `   Function: ${functionName} ${alreadyExisted ? "(already existed)" : "(created)"}`
  );

  console.log("\n--- Setup complete! ---");
  console.log("\nAdd these environment variables to Railway:");
  console.log(`  REMOTION_FUNCTION_NAME=${functionName}`);
  console.log(`  REMOTION_SERVE_URL=${serveUrl}`);
  console.log(`  REMOTION_AWS_REGION=${REGION}`);

  return { bucketName, serveUrl, functionName };
}

// Run directly
if (require.main === module) {
  setupLambda()
    .then((result) => {
      console.log("\nResult:", JSON.stringify(result, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error("Setup failed:", err);
      process.exit(1);
    });
}
