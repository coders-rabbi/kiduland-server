import { z } from 'zod';

const loginLearnerValidation = z.object({
  body: z.object({
    // Registration stores emails lowercased, so match that here.
    email: z
      .string({ message: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Invalid email address'),
    password: z
      .string({ message: 'Password is required' })
      .min(1, 'Password is required'),
  }),
});

const refreshTokenValidation = z.object({
  body: z.object({
    refreshToken: z
      .string({ message: 'Refresh token is required' })
      .min(1, 'Refresh token is required'),
  }),
});

const forgotPasswordValidation = z.object({
  body: z.object({
    email: z
      .string({ message: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Invalid email address'),
  }),
});

const resetToken = z
  .string({ message: 'Reset link is missing' })
  .regex(/^[a-f0-9]{64}$/, 'This reset link is not valid');

const checkResetTokenValidation = z.object({
  body: z.object({ token: resetToken }),
});

// Same rule as registration: at least 6 characters.
const resetPasswordValidation = z.object({
  body: z
    .object({
      token: resetToken,
      password: z
        .string({ message: 'New password is required' })
        .min(6, 'Password must be at least 6 characters')
        .max(128, 'Password must be at most 128 characters'),
      confirmPassword: z.string({ message: 'Please confirm the new password' }),
    })
    .refine((b) => b.password === b.confirmPassword, {
      message: 'Passwords do not match',
      path: ['confirmPassword'],
    }),
});

export const LearnerAuthValidation = {
  loginLearnerValidation,
  refreshTokenValidation,
  forgotPasswordValidation,
  checkResetTokenValidation,
  resetPasswordValidation,
};
