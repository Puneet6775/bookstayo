import { z } from "zod";
export const localToday = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
export const searchSchema = z
  .object({
    destination: z.string(),
    checkin: z.iso
      .date("Choose a check-in date")
      .refine(
        (v) => !Number.isNaN(Date.parse(v)) && v >= localToday(),
        "Check-in must be today or later",
      ),
    checkout: z.iso.date("Choose a check-out date"),
    adults: z.coerce.number().int().min(1).max(12),
    children: z.coerce.number().int().min(0).max(8),
    rooms: z.coerce.number().int().min(1).max(6),
  })
  .refine((v) => v.checkout > v.checkin, {
    message: "Check-out must be after check-in",
    path: ["checkout"],
  })
  .refine((v) => v.adults >= v.rooms, {
    message: "Select at least one adult per room",
    path: ["rooms"],
  });
export type SearchValues = z.input<typeof searchSchema>;
