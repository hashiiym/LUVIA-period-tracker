import { z } from "zod";
import {
  CARE_REQUEST_OPTIONS,
  SHARING_SCOPES,
  type ApiErrorPayload,
} from "@/types/domain";

/** Strict local calendar date string (YYYY-MM-DD), never elapsed UTC milliseconds. */
export const localDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format")
  .refine((value) => {
    const [y, m, d] = value.split("-").map(Number);
    if (!y || !m || !d) return false;
    const candidate = new Date(Date.UTC(y, m - 1, d));
    return (
      candidate.getUTCFullYear() === y &&
      candidate.getUTCMonth() === m - 1 &&
      candidate.getUTCDate() === d
    );
  }, "Enter a valid calendar date");

export const sharingScopeSchema = z.enum(SHARING_SCOPES);

export const careRequestOptionSchema = z.enum(CARE_REQUEST_OPTIONS);

export const loveNoteBodySchema = z
  .string()
  .trim()
  .min(1, "Write a short message before sending.")
  .max(500, "Messages must be 500 characters or fewer.");

export const adultEligibilitySchema = z.object({
  adultEligible: z.literal(true, {
    error: "You must confirm you are 18 or older to use Luvia.",
  }),
  privacyAcknowledged: z.literal(true, {
    error: "Please review and acknowledge the privacy notice.",
  }),
});

export const authCredentialsSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
});

export const onboardingOptionalProfileSchema = z.object({
  nickname: z.string().trim().max(40, "Nickname must be 40 characters or fewer.").optional(),
  usualCycleLength: z
    .number()
    .int()
    .min(15, "Must be at least 15 days.")
    .max(90, "Must be 90 days or fewer.")
    .nullable()
    .optional(),
  usualPeriodDuration: z
    .number()
    .int()
    .min(1, "Must be at least 1 day.")
    .max(14, "Must be 14 days or fewer.")
    .nullable()
    .optional(),
});

/**
 * Safe error envelope that never leaks account existence, stack traces, or health data.
 */
export function createSafeApiError(
  code: ApiErrorPayload["code"],
  message: string,
  fieldErrors?: Record<string, string[]>,
): ApiErrorPayload {
  return fieldErrors ? { code, message, fieldErrors } : { code, message };
}
