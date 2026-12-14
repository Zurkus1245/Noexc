import { z } from "zod";

// Build-time settings of the admin page (ADR 0020). Local sign-in exists only against a development API.
const EnvSchema = z.object({
  VITE_API_URL: z.url(),
  VITE_AUTH_MODE: z.enum(["email", "local"]).default("email"),
});

const env = EnvSchema.parse(import.meta.env);

export const API_URL = env.VITE_API_URL;
export const AUTH_MODE = env.VITE_AUTH_MODE;
