import { z } from "zod";
import { localDateSchema } from "@/lib/validation/schemas";

export const createPeriodSchema = z
  .object({
    startDate: localDateSchema,
    endDate: localDateSchema.nullable().optional(),
    privateNotes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((data) => !data.endDate || data.endDate >= data.startDate, {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  });

export const updatePeriodSchema = z
  .object({
    startDate: localDateSchema.optional(),
    endDate: localDateSchema.nullable().optional(),
    privateNotes: z.string().trim().max(2000).nullable().optional(),
  })
  .refine(
    (data) =>
      !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      message: "End date must be on or after start date.",
      path: ["endDate"],
    },
  );

export const onboardingSubmitSchema = z.object({
  role: z.enum(["personal", "partner"]),
  adultEligible: z.literal(true, {
    error: "You must confirm you are 18 or older.",
  }),
  privacyAcknowledged: z.literal(true, {
    error: "Please acknowledge the privacy notice.",
  }),
  nickname: z.string().trim().max(40).nullable().optional(),
  timezone: z.string().trim().min(1).max(64).default("UTC"),
  goal: z.string().trim().max(80).nullable().optional(),
  regularity: z
    .enum(["regular", "somewhat_irregular", "irregular", "unknown"])
    .nullable()
    .optional(),
  usualCycleLength: z.number().int().min(15).max(90).nullable().optional(),
  usualPeriodDuration: z.number().int().min(1).max(14).nullable().optional(),
  lastPeriodStart: localDateSchema.nullable().optional(),
  lastPeriodEnd: localDateSchema.nullable().optional(),
});

export const updatePreferencesSchema = z.object({
  nickname: z.string().trim().max(40).nullable().optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  usualCycleLength: z.number().int().min(15).max(90).nullable().optional(),
  usualPeriodDuration: z.number().int().min(1).max(14).nullable().optional(),
  regularity: z
    .enum(["regular", "somewhat_irregular", "irregular", "unknown"])
    .nullable()
    .optional(),
  predictionMode: z.enum(["active", "paused"]).optional(),
  showFertilityEstimates: z.boolean().optional(),
  weekStart: z.union([z.literal(0), z.literal(1)]).optional(),
});
