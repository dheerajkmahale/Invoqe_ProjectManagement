import { z } from 'zod';

export const roleSchema = z.enum(['ADMIN', 'MEMBER']);
export const taskStatusSchema = z.enum(['TODO', 'IN_PROGRESS', 'DONE']);
export const prioritySchema = z.enum(['LOW', 'MEDIUM', 'HIGH']);

const colorHexSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, 'Accent color must be a valid 6-digit hex color.');

const nullableDateSchema = z
  .string()
  .datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
  .nullable()
  .optional()
  .transform((val) => {
    if (!val) return null;
    const date = new Date(val);
    return Number.isNaN(date.getTime()) ? null : date;
  });

export const signupSchema = z
  .object({
    name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
    email: z.string().trim().email('A valid email address is required.').max(160).toLowerCase(),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters long.')
      .max(128)
      .regex(/[A-Za-z]/, 'Password must contain at least one letter.')
      .regex(/[0-9]/, 'Password must contain at least one number.'),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email('A valid email address is required.').max(160).toLowerCase(),
    password: z.string().min(1, 'Password is required.').max(128),
  })
  .strict();

export const createProjectSchema = z
  .object({
    title: z.string().trim().min(3, 'Project title must be at least 3 characters.').max(120),
    description: z.string().trim().max(1000).optional().default(''),
    accentColor: colorHexSchema.optional().default('#0f766e'),
  })
  .strict();

export const updateProjectSchema = z
  .object({
    title: z.string().trim().min(3, 'Project title must be at least 3 characters.').max(120).optional(),
    description: z.string().trim().max(1000).optional(),
    accentColor: colorHexSchema.optional(),
    archived: z.boolean().optional(),
  })
  .strict();

export const addMemberSchema = z
  .object({
    userId: z.string().min(1).max(128).optional(),
    email: z.string().trim().email('Valid email is required.').max(160).toLowerCase().optional(),
    role: roleSchema.optional().default('MEMBER'),
  })
  .strict()
  .refine((val) => Boolean(val.userId || val.email), {
    message: 'Either userId or email must be provided.',
  });

export const updateMemberRoleSchema = z
  .object({
    role: roleSchema,
  })
  .strict();

export const checklistItemInputSchema = z.object({
  title: z.string().trim().min(1, 'Checklist item title is required.').max(200),
  completed: z.boolean().optional().default(false),
});

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(2, 'Task title must be at least 2 characters.').max(160),
    description: z.string().trim().max(4000).optional().default(''),
    status: taskStatusSchema.optional().default('TODO'),
    priority: prioritySchema.optional().default('MEDIUM'),
    dueDate: nullableDateSchema,
    assigneeId: z.string().min(1).max(128).nullable().optional(),
    labels: z.array(z.string().trim().min(1).max(32)).max(8).optional().default([]),
    checklist: z.array(checklistItemInputSchema).max(30).optional().default([]),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(2, 'Task title must be at least 2 characters.').max(160).optional(),
    description: z.string().trim().max(4000).optional(),
    status: taskStatusSchema.optional(),
    priority: prioritySchema.optional(),
    dueDate: nullableDateSchema,
    order: z.number().int().min(0).max(10000).optional(),
    assigneeId: z.string().min(1).max(128).nullable().optional(),
    labels: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
  })
  .strict();

export const createChecklistItemSchema = z
  .object({
    title: z.string().trim().min(1, 'Subtask title cannot be empty.').max(200),
  })
  .strict();

export const updateChecklistItemSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    completed: z.boolean().optional(),
    order: z.number().int().min(0).max(10000).optional(),
  })
  .strict();

export const createCommentSchema = z
  .object({
    content: z.string().trim().min(1, 'Comment cannot be empty.').max(2000),
  })
  .strict();
