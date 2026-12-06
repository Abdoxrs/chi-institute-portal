import { z } from "zod";

export const ROLES = ["STUDENT", "DOCTOR", "ADMIN"] as const;
export type UserRole = (typeof ROLES)[number];

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, "Academic ID or Email is required"),
  password: z.string().min(1, "Password is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(10, "Invalid reset token"),
  newPassword: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .regex(/[A-Za-z]/, "Password must include at least one letter")
    .regex(/[0-9]/, "Password must include at least one number"),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  bio: z.string().trim().max(500).optional().or(z.literal("")),
  avatarUrl: z.string().trim().optional().or(z.literal("")),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(6, "New password must be at least 6 characters")
    .regex(/[A-Za-z]/, "New password must include at least one letter")
    .regex(/[0-9]/, "New password must include at least one number"),
});

export const materialSchema = z.object({
  courseId: z.string().min(1),
  type: z.enum(["LECTURE", "SHEET"]),
  title: z.string().trim().min(2).max(120),
  fileName: z.string().min(1),
  fileUrl: z.string().min(1),
  fileSize: z.number().int().nonnegative(),
});

export const gradeSubmissionSchema = z.object({
  submissionId: z.string().min(1),
  grade: z.number().min(0).max(20),
  feedback: z.string().trim().max(500).optional().or(z.literal("")),
});

export const enrollmentScoresSchema = z.object({
  enrollmentId: z.string().min(1),
  sheetScore: z.number().min(0).max(20).nullable(),
  midtermScore: z.number().min(0).max(20).nullable(),
  finalExamScore: z.number().min(0).max(60).nullable(),
});

export const examQuestionInputSchema = z.object({
  type: z.enum(["MCQ", "TRUE_FALSE"]),
  prompt: z.string().trim().min(3, "Question prompt is required"),
  options: z.array(z.string().trim().min(1)).min(2).max(6),
  correctOptionIndex: z.number().int().min(0),
  marks: z.number().positive(),
});

export const createExamSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  durationMinutes: z.number().int().min(1).max(240),
  startAt: z.string().min(1),
  deadlineAt: z.string().min(1),
  countsTowardGrade: z.enum(["QUIZ", "MIDTERM", "FINAL", "NONE"]),
  questions: z.array(examQuestionInputSchema).min(1, "Add at least one question"),
});

export const announcementSchema = z.object({
  courseId: z.string().min(1),
  title: z.string().trim().min(2).max(120),
  content: z.string().trim().min(3).max(2000),
});

export const attendanceBatchSchema = z.object({
  courseId: z.string().min(1),
  date: z.string().min(1),
  records: z.array(
    z.object({
      studentId: z.string().min(1),
      status: z.enum(["PRESENT", "ABSENT", "EXCUSED"]),
      notes: z.string().trim().max(200).optional().or(z.literal("")),
    })
  ),
});

export const courseAdminSchema = z.object({
  id: z.string().optional(),
  code: z.string().trim().min(2).max(16).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  creditHours: z.number().int().min(1).max(6),
  academicYear: z.number().int().min(1).max(4),
  semesterNumber: z.number().int().min(1).max(2),
  doctorId: z.string().min(1),
});

export const scheduleSlotSchema = z.object({
  courseId: z.string().min(1),
  dayOfWeek: z.enum(["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"]),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  sessionType: z.enum(["LECTURE", "LAB"]),
  room: z.string().trim().min(1).max(60),
});

export const finalExamSlotSchema = z.object({
  courseId: z.string().min(1),
  examDate: z.string().min(1),
  timeSlot: z.string().trim().min(3).max(60),
  hall: z.string().trim().min(1).max(60),
});
