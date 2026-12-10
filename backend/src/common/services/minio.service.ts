import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/config/env";

export class MinioService {
  private client: S3Client;
  private bucketName: string;

  constructor() {
    this.bucketName = env.MINIO_BUCKET_NAME;
    const endpoint = `${env.MINIO_USE_SSL ? "https" : "http"}://${env.MINIO_ENDPOINT}:${env.MINIO_PORT}`;

    this.client = new S3Client({
      endpoint,
      region: "us-east-1",
      credentials: {
        accessKeyId: env.MINIO_ACCESS_KEY,
        secretAccessKey: env.MINIO_SECRET_KEY,
      },
      forcePathStyle: true, // Required for MinIO
    });
  }

  public getClient(): S3Client {
    return this.client;
  }

  public getBucketName(): string {
    return this.bucketName;
  }

  /**
   * Ensure that the default MinIO bucket exists, creating it if necessary.
   */
  public async ensureBucketExists(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucketName }));
    } catch (error: any) {
      if (error.name === "NotFound" || error.$metadata?.httpStatusCode === 404) {
        console.log(`📦 Bucket "${this.bucketName}" not found. Creating it...`);
        await this.client.send(new CreateBucketCommand({ Bucket: this.bucketName }));
        console.log(`✅ Bucket "${this.bucketName}" created successfully.`);
      } else {
        console.warn(`⚠️ Warning: HeadBucket check failed: ${error.message}`);
      }
    }
  }

  /**
   * Generate a presigned PUT URL for client-side direct uploads.
   */
  public async getPresignedUploadUrl(
    fileKey: string,
    contentType: string,
    expiresInSeconds: number = 900
  ): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
      ContentType: contentType,
    });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }

  /**
   * Generate a presigned GET URL for viewing private files (damage photos, invoices).
   */
  public async getPresignedDownloadUrl(
    fileKey: string,
    expiresInSeconds: number = 3600
  ): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: fileKey,
    });
    return getSignedUrl(this.client, command, { expiresIn: expiresInSeconds });
  }

  /**
   * Direct server-side upload of a file buffer or stream.
   */
  public async uploadFile(
    fileKey: string,
    body: Buffer | Uint8Array,
    contentType: string
  ): Promise<string> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
        Body: body,
        ContentType: contentType,
      })
    );
    return fileKey;
  }

  /**
   * Delete a file from the bucket.
   */
  public async deleteFile(fileKey: string): Promise<void> {
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucketName,
        Key: fileKey,
      })
    );
  }
}

export const minioService = new MinioService();
