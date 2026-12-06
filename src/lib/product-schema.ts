import { z } from "zod";

export const productInputSchema = z.object({
  id: z.string().trim().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase product slug."),
  name: z.string().trim().min(1).max(200), brand: z.string().trim().min(1).max(100),
  category: z.string().trim().min(1).max(100), description: z.string().trim().min(1).max(5000),
  price: z.number().int().positive(), old: z.number().int().positive().nullable(),
  rating: z.number().min(0).max(5), stock: z.number().int().min(0),
  stockStatus: z.string().trim().min(1).max(40), priceStatus: z.string().trim().min(1).max(40),
  tag: z.string().max(100), image: z.string().trim().url(), images: z.array(z.string().trim().url()).min(1),
  features: z.array(z.string().trim().min(1).max(500)),
});
