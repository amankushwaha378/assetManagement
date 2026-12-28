export type Catalog = "departments" | "categories" | "models";

export type PolicyVersion = { version: number; publishedAt: string };
export type ReceiptPolicy = PolicyVersion & { policyText: string };
export type PublishPolicyInput = { policyText: string; expectedVersion: number };
