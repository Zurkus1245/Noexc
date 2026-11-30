import { z } from 'zod';
import { BODY_MEASUREMENTS, BodyEntryValuesSchema, LocalDateSchema, type BodyEntryValues, type LocalDate } from '@noexcuse/contracts';
import { daysBetween } from '@noexcuse/domain';
import { isBlank, parseOptionalDecimal } from '../../../shared/forms/number-input';

export type BodyFormValues = { date: string } & Record<(typeof BODY_MEASUREMENTS)[number], string>;

const shape = BodyEntryValuesSchema.shape;
const optional = (schema: z.ZodType) => (value: string) => isBlank(value) || schema.safeParse(parseOptionalDecimal(value)).success;

// Per-field ranges from the contract; "at least one measurement" and "not after today" are form-level checks.
export const bodyFormSchema = (today: LocalDate) =>
  z
    .object({
      date: z.string().refine((value) => LocalDateSchema.safeParse(value).success && daysBetween(today, value) <= 0),
      weightKg: z.string().refine(optional(shape.weightKg)),
      waistCm: z.string().refine(optional(shape.waistCm)),
      chestCm: z.string().refine(optional(shape.chestCm)),
      hipsCm: z.string().refine(optional(shape.hipsCm)),
      bicepsCm: z.string().refine(optional(shape.bicepsCm)),
    })
    .refine((values) => BODY_MEASUREMENTS.some((key) => !isBlank(values[key])), { path: ['weightKg'], error: 'atLeastOne' });

export const toBodyValues = (values: BodyFormValues): BodyEntryValues =>
  BodyEntryValuesSchema.parse(Object.fromEntries(BODY_MEASUREMENTS.map((key) => [key, parseOptionalDecimal(values[key])])));

export const emptyBodyForm = (date: LocalDate): BodyFormValues => ({
  date,
  weightKg: '',
  waistCm: '',
  chestCm: '',
  hipsCm: '',
  bicepsCm: '',
});
