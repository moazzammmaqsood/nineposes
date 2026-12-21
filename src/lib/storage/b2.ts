import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

/**
 * Backblaze B2 through its S3-compatible API.
 * B2_ENDPOINT looks like https://s3.eu-central-003.backblazeb2.com
 */
let _client: S3Client | undefined;
function client() {
  if (!_client) {
    _client = new S3Client({
      endpoint: req("B2_ENDPOINT"),
      region: req("B2_REGION"),
      credentials: { accessKeyId: req("B2_KEY_ID"), secretAccessKey: req("B2_APPLICATION_KEY") },
    });
  }
  return _client;
}

function req(name: string) {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is not set`);
  return v;
}

const bucket = () => req("B2_BUCKET");

export const ALLOWED_UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;

/** One-time link the browser uses to upload straight to B2. */
export async function presignUpload(key: string, contentType: string) {
  const cmd = new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType });
  return getSignedUrl(client(), cmd, { expiresIn: 10 * 60 });
}

/** Short-lived read link, used for showing images and handing them to AI providers. */
export async function presignDownload(key: string, expiresIn = 60 * 60) {
  return getSignedUrl(client(), new GetObjectCommand({ Bucket: bucket(), Key: key }), { expiresIn });
}

export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await client().send(new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }));
  return key;
}

export async function getObjectBytes(key: string): Promise<Uint8Array> {
  const res = await client().send(new GetObjectCommand({ Bucket: bucket(), Key: key }));
  if (!res.Body) throw new Error(`Empty object: ${key}`);
  return res.Body.transformToByteArray();
}

/** Download a provider's output URL and store it in B2. */
export async function copyUrlToStorage(url: string, key: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Download failed (${res.status}) for provider output`);
  const type = res.headers.get("content-type") ?? "image/png";
  await putObject(key, new Uint8Array(await res.arrayBuffer()), type);
  return key;
}

export async function deleteObject(key: string) {
  await client().send(new DeleteObjectCommand({ Bucket: bucket(), Key: key }));
}

/** Store a provider result (URL or bytes) in B2 under the given key. */
export async function saveResult(result: { outputUrl: string } | { bytes: Uint8Array; mimeType: string }, key: string) {
  if ("outputUrl" in result) return copyUrlToStorage(result.outputUrl, key);
  return putObject(key, result.bytes, result.mimeType);
}

export const keys = {
  raw: (orgId: string, orderId: string, file: string) => `orgs/${orgId}/orders/${orderId}/raw/${file}`,
  clean: (orgId: string, garmentId: string) => `orgs/${orgId}/garments/${garmentId}/clean.png`,
  preview: (orgId: string, garmentId: string, generationId: string) => `orgs/${orgId}/garments/${garmentId}/preview/${generationId}.jpg`,
  output: (orgId: string, garmentId: string, generationId: string, ext = "png") =>
    `orgs/${orgId}/garments/${garmentId}/out/${generationId}.${ext}`,
  model: (modelId: string, file: string) => `models/${modelId}/${file}`,
};
