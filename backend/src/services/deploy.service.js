import {
  DeleteObjectsCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import mime from "mime-types";

let s3Client = null;

function getAwsConfig() {
  const region = process.env.AWS_REGION?.trim();
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim();
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim();
  const bucket = process.env.S3_BUCKET_NAME?.trim();
  const cloudFrontUrl = process.env.CLOUDFRONT_URL?.trim().replace(/\/+$/, "");

  const missing = [];
  if (!region) missing.push("AWS_REGION");
  if (!accessKeyId) missing.push("AWS_ACCESS_KEY_ID");
  if (!secretAccessKey) missing.push("AWS_SECRET_ACCESS_KEY");
  if (!bucket) missing.push("S3_BUCKET_NAME");
  if (!cloudFrontUrl) missing.push("CLOUDFRONT_URL");

  if (missing.length > 0) {
    const err = new Error(
      `Deployment is not configured on the server (missing ${missing.join(", ")}).`
    );
    err.status = 500;
    throw err;
  }

  return { region, accessKeyId, secretAccessKey, bucket, cloudFrontUrl };
}

function getS3Client({ region, accessKeyId, secretAccessKey }) {
  if (!s3Client) {
    s3Client = new S3Client({
      region,
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });
  }
  return s3Client;
}

export function getShortId(projectId) {
  return String(projectId || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 8);
}

export async function uploadBuildToS3(projectId, files) {
  if (!Array.isArray(files) || files.length === 0) {
    const err = new Error("No built files found in dist/ to deploy.");
    err.status = 400;
    throw err;
  }

  const config = getAwsConfig();
  const client = getS3Client(config);

  const shortId = getShortId(projectId);
  const prefix = `deploys/${shortId}/`;

  await Promise.all(
    files.map(({ relativePath, buffer }) => {
      const cleanRel = String(relativePath || "").replace(/^\/+/, "");
      const key = `${prefix}${cleanRel}`;
      const contentType = mime.lookup(cleanRel) || "application/octet-stream";

      return client.send(
        new PutObjectCommand({
          Bucket: config.bucket,
          Key: key,
          Body: buffer,
          ContentType: contentType,
          CacheControl: cleanRel.endsWith(".html")
            ? "no-cache"
            : "public, max-age=31536000, immutable",
        })
      );
    })
  );

  return `${config.cloudFrontUrl}/deploys/${shortId}/`;
}

function extractPrefixFromDeployUrl(deployUrl) {
  if (!deployUrl || typeof deployUrl !== "string") return null;
  try {
    const pathname = new URL(deployUrl).pathname.replace(/^\/+/, "");
    if (!pathname) return null;
    const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;
    if (normalized === "/" || normalized === "deploys/") return null;
    return normalized;
  } catch {
    return null;
  }
}

export async function deleteBuildFromS3(projectId, deployUrl = null) {
  const shortId = getShortId(projectId);
  const prefixes = new Set();

  if (shortId) {
    prefixes.add(`deploys/${shortId}/`);
  }

  const urlPrefix = extractPrefixFromDeployUrl(deployUrl);
  if (urlPrefix) {
    prefixes.add(urlPrefix);
  }

  if (prefixes.size === 0) {
    return { deletedCount: 0 };
  }

  const config = getAwsConfig();
  const client = getS3Client(config);

  let deletedCount = 0;

  for (const prefix of prefixes) {
    let continuationToken;
    do {
      const listResponse = await client.send(
        new ListObjectsV2Command({
          Bucket: config.bucket,
          Prefix: prefix,
          ContinuationToken: continuationToken,
        })
      );

      const objects = (listResponse.Contents || [])
        .filter((item) => item?.Key && item.Key.startsWith(prefix))
        .map((item) => ({ Key: item.Key }));

      if (objects.length > 0) {
        await client.send(
          new DeleteObjectsCommand({
            Bucket: config.bucket,
            Delete: {
              Objects: objects,
              Quiet: true,
            },
          })
        );
        deletedCount += objects.length;
      }

      continuationToken = listResponse.IsTruncated
        ? listResponse.NextContinuationToken
        : undefined;
    } while (continuationToken);
  }

  return { deletedCount };
}