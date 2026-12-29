import { z } from 'zod';

const loginAdminValidation = z.object({
  body: z.object({
    email: z
      .string({ message: 'Email is required' })
      .trim()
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

export const AdminAuthValidation = {
  loginAdminValidation,
  refreshTokenValidation,
};
