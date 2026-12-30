import { z } from "zod";

export const signatureSchema = z.object({
  name: z.string().trim().min(1, "Enter your full name.").max(240),
  accepted: z
    .boolean()
    .refine(Boolean, "Confirm receipt and accept the policy before signing."),
});

export type SignatureFormValues = z.infer<typeof signatureSchema>;
