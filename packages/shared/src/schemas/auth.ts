import { z } from "zod";

export const registerInputSchema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(12).max(128),
  deviceName: z.string().min(1).max(120).optional(),
});

export const loginInputSchema = z.object({
  email: z.string().email().transform((v) => v.trim().toLowerCase()),
  password: z.string().min(1).max(128),
  deviceName: z.string().min(1).max(120).optional(),
});

export const refreshInputSchema = z.object({
  refreshToken: z.string().min(10),
});

export const authTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  expiresIn: z.number().int().positive(),
  user: z.object({
    id: z.string(),
    email: z.string().email(),
  }),
  deviceId: z.string(),
});

export const deviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  lastSeenAt: z.string(),
  revokedAt: z.string().nullable(),
});

export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
export type AuthTokens = z.infer<typeof authTokensSchema>;
