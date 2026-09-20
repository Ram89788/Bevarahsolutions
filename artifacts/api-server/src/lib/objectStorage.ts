import { randomUUID } from "node:crypto";

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

export class ObjectNotFoundError extends Error {
  constructor() {
    super("Object not found");
    this.name = "ObjectNotFoundError";
  }
}

function privateObjectDir(): string {
  const dir = process.env.PRIVATE_OBJECT_DIR;
  if (!dir) {
    throw new Error("PRIVATE_OBJECT_DIR is not configured");
  }
  return dir.replace(/\/+$/, "");
}

function parseObjectPath(path: string): {
  bucketName: string;
  objectName: string;
} {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const parts = normalized.split("/");
  if (parts.length < 3 || !parts[1] || !parts.slice(2).join("/")) {
    throw new Error("Invalid object storage path");
  }
  return { bucketName: parts[1], objectName: parts.slice(2).join("/") };
}

function normalizeObjectPath(rawPath: string): string {
  const dir = privateObjectDir();
  const { bucketName, objectName } = parseObjectPath(`${dir}/uploads/${rawPath}`);
  const dirParts = parseObjectPath(dir);
  if (bucketName !== dirParts.bucketName || !objectName.startsWith(`${dirParts.objectName}/`)) {
    throw new Error("Invalid private object directory");
  }
  return `/objects/${objectName.slice(dirParts.objectName.length + 1)}`;
}

async function signObjectUrl(
  objectPath: string,
  method: "PUT" | "GET" | "HEAD",
  ttlSeconds: number,
): Promise<string> {
  const { bucketName, objectName } = parseObjectPath(objectPath);
  const response = await fetch(
    `${REPLIT_SIDECAR_ENDPOINT}/object-storage/signed-object-url`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bucket_name: bucketName,
        object_name: objectName,
        method,
        expires_at: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
      }),
      signal: AbortSignal.timeout(30_000),
    },
  );
  if (!response.ok) {
    throw new Error(`Failed to sign object URL (${response.status})`);
  }
  const body = (await response.json()) as { signed_url?: string };
  if (!body.signed_url) {
    throw new Error("Object storage returned no signed URL");
  }
  return body.signed_url;
}

export async function createResumeUpload(): Promise<{
  uploadURL: string;
  objectPath: string;
}> {
  const objectId = randomUUID();
  if (!process.env.PRIVATE_OBJECT_DIR) {
    const port = process.env.PORT || 5000;
    return {
      uploadURL: `http://localhost:${port}/api/internship-applications/resumes/${objectId}`,
      objectPath: `/objects/${objectId}`,
    };
  }
  const dir = privateObjectDir();
  const { bucketName, objectName } = parseObjectPath(`${dir}/uploads/${objectId}`);
  const uploadURL = await signObjectUrl(
    `/${bucketName}/${objectName}`,
    "PUT",
    15 * 60,
  );
  const dirParts = parseObjectPath(dir);
  return {
    uploadURL,
    objectPath: `/objects/${objectName.slice(dirParts.objectName.length + 1)}`,
  };
}

export async function assertPrivateObjectExists(objectPath: string): Promise<void> {
  if (!process.env.PRIVATE_OBJECT_DIR) {
    return;
  }
  if (!objectPath.startsWith("/objects/")) {
    throw new ObjectNotFoundError();
  }
  const dir = privateObjectDir();
  const dirParts = parseObjectPath(dir);
  const objectName = objectPath.slice("/objects/".length);
  if (!objectName || objectName.includes("..")) {
    throw new ObjectNotFoundError();
  }
  const filePath = `/${dirParts.bucketName}/${dirParts.objectName}/${objectName}`;
  const headURL = await signObjectUrl(filePath, "HEAD", 60);
  const response = await fetch(headURL, {
    method: "HEAD",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new ObjectNotFoundError();
  }
}

export async function createResumeDownload(objectPath: string): Promise<string> {
  if (!objectPath.startsWith("/objects/")) {
    throw new ObjectNotFoundError();
  }
  const dirParts = parseObjectPath(privateObjectDir());
  const objectName = objectPath.slice("/objects/".length);
  if (!objectName || objectName.includes("..")) {
    throw new ObjectNotFoundError();
  }
  return signObjectUrl(
    `/${dirParts.bucketName}/${dirParts.objectName}/${objectName}`,
    "GET",
    5 * 60,
  );
}