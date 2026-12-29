import { z } from 'zod';

const kidsRegistrationFields = {
  learnerName: z
    .string({ message: 'Learner name is required' })
    .trim()
    .min(1, 'Learner name is required'),
  parentName: z
    .string({ message: 'Parent name is required' })
    .trim()
    .min(1, 'Parent name is required'),
  email: z
    .string({ message: 'Email is required' })
    .trim()
    .toLowerCase()
    .email('Invalid email address'),
  phone: z
    .string({ message: 'Phone is required' })
    .trim()
    .min(1, 'Phone is required'),
  password: z
    .string({ message: 'Password is required' })
    .min(6, 'Password must be at least 6 characters'),
  relationshipWithChild: z
    .string({ message: 'Relationship with child is required' })
    .trim()
    .min(1, 'Relationship with child is required'),
  preferredLanguage: z
    .string({ message: 'Preferred language is required' })
    .trim()
    .min(1, 'Preferred language is required'),
};

const createKidsRegistrationSchemaValidation = z.object({
  body: z.object(kidsRegistrationFields),
});

const updateKidsRegistrationSchemaValidation = z.object({
  body: z
    .object(kidsRegistrationFields)
    .partial()
    .refine((body) => Object.keys(body).length > 0, {
      message: 'At least one field is required to update',
    }),
});

export const kidsRegistrationValidation = {
  createKidsRegistrationSchemaValidation,
  updateKidsRegistrationSchemaValidation,
};
