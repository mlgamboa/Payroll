import { z } from "zod";

const id = z.coerce.number().int().positive();
const name = z.string().trim().min(1).max(100);
const amount = z.number().positive().max(10_000_000).multipleOf(0.01);
const date = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, "Use HH:MM");
const optionalText = z.string().trim().max(255).nullish().transform((value) => value || null);

export const idParams = z.object({ id });
export const departmentBody = z.object({ name });
export const gradeBody = z.object({ grade: z.string().trim().min(1).max(50), dailyRate: amount });

export const employeeBody = z.object({
  employeeNo: z.string().trim().min(1).max(20),
  firstName: name,
  lastName: name,
  departmentId: id,
  hiredDate: date.nullish().transform((value) => value ?? null),
  email: z.string().trim().transform((value) => value || null)
    .pipe(z.email().max(254).nullable()).nullish(),
  status: z.enum(["active", "inactive"]).default("active"),
  lateExempt: z.boolean().default(false),
  premiumExempt: z.boolean().default(false),
});

export const rateBody = z.object({
  dailyRate: z.number().positive().max(10_000_000).multipleOf(0.0001),
  effectiveFrom: date,
  salaryGradeId: id.nullish().transform((value) => value ?? null),
});

export const newEmployeeBody = employeeBody.extend({ rate: rateBody });

export const dateQuery = z.object({ date });

export const attendanceBody = z.object({
  date,
  entries: z.array(
    z.object({
      employeeId: id,
      status: z.enum(["none", "present", "half", "absent", "custom", "leave"]),
      regularMinutes: z.number().int().min(1).max(1440).nullish(),
      shiftStart: time,
      shiftEnd: time,
      timeIn: time.nullish().transform((value) => value || null),
      timeOut: time.nullish().transform((value) => value || null),
      lateMinutes: z.number().int().min(0).max(1440).optional(),
      otMinutes: z.number().int().min(0).max(1440).default(0),
      remarks: optionalText,
    }).refine((row) => (row.status === "custom") === (row.regularMinutes != null),
      "Enter regular minutes only for custom attendance"),
  ).max(200),
});

export const holidayBody = z.object({
  date,
  name,
  type: z.enum(["regular", "special"]),
  multiplier: z.number().min(1).max(5).multipleOf(0.01),
});

export const periodBody = z.object({
  startDate: date.refine((value) => ["11", "26"].includes(value.slice(8)), "A cutoff starts on the 11th or 26th"),
  payDate: date.nullish().transform((value) => value ?? null),
  allowanceDate: date.nullish(),
});

export const itemBody = z.object({
  employeeId: id,
  type: z.enum(["allowance", "deduction"]),
  category: z.string().trim().min(1).max(50),
  description: optionalText,
  amount,
});

export const settingsBody = z.object({
  otMultiplier: z.number().min(1).max(3).multipleOf(0.01),
  holidayOtMultiplier: z.number().min(1).max(3).multipleOf(0.01),
  hoursPerDay: z.number().min(1).max(24).multipleOf(0.01),
});
