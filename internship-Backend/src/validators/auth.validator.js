'use strict';
const { z } = require('zod');

const uuid = z.string().uuid('Must be a valid ID');
const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/\d/, 'Password must contain a number');

const name = (label) => z.string().trim().min(2, `${label} must be at least 2 characters`).max(150);
const contactNumber = z.string().trim().regex(/^\+?[0-9\s\-()]{7,20}$/, 'Enter a valid contact number');

// Role is never accepted from the client: each register endpoint fixes it.
const baseRegistration = z.object({
  fullName: name('Full name'),
  fatherName: name("Father's name"),
  contactNumber,
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  domainId: uuid,
});

const passwordsMatch = [(d) => d.password === d.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' }];

const registerStudent = baseRegistration
  .extend({ education: z.string().trim().max(500).optional() })
  .refine(...passwordsMatch);

const registerInstructor = baseRegistration
  .extend({ qualifications: z.string().trim().max(2000).optional() })
  .refine(...passwordsMatch);

const login = z.object({ email: emailSchema, password: z.string().min(1, 'Password is required').max(128) });

module.exports = { uuid, emailSchema, passwordSchema, registerStudent, registerInstructor, login };
