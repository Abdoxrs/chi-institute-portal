"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { hasTimeOverlap, parseTimeRange, parseTimeToMinutes } from "@/lib/schedule-conflicts";
import { removeUnreferencedUpload } from "@/lib/upload-files";
import {
  adminResetPasswordSchema,
  courseAdminSchema,
  finalExamSlotSchema,
  scheduleSlotSchema,
  unlockRegistrationSchema,
} from "@/lib/validation";

export async function unlockStudentRegistrationAction(input: {
  studentId: string;
  academicYear: number;
  semesterNumber: number;
}): Promise<{ success?: string; error?: string }> {
  const admin = await requireRole(["ADMIN"]);
  const parsed = unlockRegistrationSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid unlock request." };
  }

  const student = await prisma.user.findFirst({
    where: { id: parsed.data.studentId, role: "STUDENT" },
    select: { id: true },
  });
  if (!student) {
    return { error: "Student account not found." };
  }

  await prisma.semesterRegistrationLock.upsert({
    where: {
      studentId_academicYear_semesterNumber: {
        studentId: parsed.data.studentId,
        academicYear: parsed.data.academicYear,
        semesterNumber: parsed.data.semesterNumber,
      },
    },
    update: {
      isLocked: false,
      unlockedByAdminId: admin.id,
    },
    create: {
      studentId: parsed.data.studentId,
      academicYear: parsed.data.academicYear,
      semesterNumber: parsed.data.semesterNumber,
      isLocked: false,
      unlockedByAdminId: admin.id,
    },
  });

  revalidatePath("/admin/users");
  revalidatePath("/student/registration");
  revalidatePath("/student");
  return { success: "Student course registration unlocked." };
}

export async function resetUserPasswordAdminAction(input: {
  userId: string;
  newPassword: string;
}) {
  await requireRole(["ADMIN"]);
  const parsed = adminResetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid password." };
  }

  const target = await prisma.user.findUnique({
    where: { id: parsed.data.userId },
    select: { id: true },
  });
  if (!target) {
    return { error: "User account not found." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({
    where: { id: parsed.data.userId },
    data: { passwordHash, sessionVersion: { increment: 1 } },
  });

  revalidatePath("/admin/users");
  return { success: "User password reset successfully." };
}

export async function upsertCourseAdminAction(input: z.infer<typeof courseAdminSchema>) {
  await requireRole(["ADMIN"]);
  const parsed = courseAdminSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid course data" };
  }

  const { id, code, name, description, creditHours, academicYear, semesterNumber, doctorId } =
    parsed.data;

  const doctor = await prisma.user.findFirst({
    where: { id: doctorId, role: "DOCTOR" },
    select: { id: true },
  });
  if (!doctor) {
    return { error: "The assigned instructor must be an existing doctor account." };
  }

  const codeOwner = await prisma.course.findUnique({ where: { code }, select: { id: true } });
  if (codeOwner && codeOwner.id !== id) {
    return { error: `Course code ${code} already exists.` };
  }

  try {
    if (id) {
      const existing = await prisma.course.findUnique({
        where: { id },
        select: {
          id: true,
          academicYear: true,
          semesterNumber: true,
          _count: { select: { enrollments: true } },
        },
      });
      if (!existing) return { error: "Course not found." };

      const termChanged =
        existing.academicYear !== academicYear || existing.semesterNumber !== semesterNumber;
      if (termChanged && existing._count.enrollments > 0) {
        return {
          error:
            "Cannot move this course to another year/semester while students are enrolled. " +
            "Remove or migrate the enrollments first.",
        };
      }

      await prisma.course.update({
        where: { id },
        data: {
          code,
          name,
          description: description || null,
          creditHours,
          academicYear,
          semesterNumber,
          doctorId,
        },
      });
    } else {
      await prisma.course.create({
        data: {
          code,
          name,
          description: description || null,
          creditHours,
          academicYear,
          semesterNumber,
          doctorId,
        },
      });
    }
  } catch (error) {
    console.error("Course save failed:", error);
    return { error: "Could not save the course. Please verify the details and try again." };
  }

  revalidatePath("/admin/courses");
  revalidatePath("/admin");
  revalidatePath("/student/registration");
  revalidatePath("/student/lectures");
  revalidatePath("/student/exams");
  revalidatePath("/student/timetable");
  revalidatePath("/doctor/courses");
  revalidatePath("/doctor/exams");
  return { success: id ? "Course updated." : "Course created." };
}

export async function deleteCourseAdminAction(
  courseId: string
): Promise<{ success?: string; error?: string }> {
  await requireRole(["ADMIN"]);

  try {
    const existing = await prisma.course.findUnique({
      where: { id: courseId },
      include: {
        materials: { select: { fileUrl: true } },
        sheetSubmissions: { select: { fileUrl: true } },
        _count: { select: { enrollments: true } },
      },
    });
    if (!existing) return { error: "Course not found." };
    if (existing._count.enrollments > 0) {
      return {
        error: `Cannot delete this course while ${existing._count.enrollments} student enrollment(s) exist.`,
      };
    }

    await prisma.course.delete({ where: { id: courseId } });
    for (const fileUrl of new Set([
      ...existing.materials.map((material) => material.fileUrl),
      ...existing.sheetSubmissions.map((submission) => submission.fileUrl),
    ])) {
      await removeUnreferencedUpload(fileUrl);
    }
  } catch (error) {
    console.error("Course delete failed:", error);
    return { error: "Could not delete the course. It may still be referenced by other records." };
  }

  revalidatePath("/admin/courses");
  revalidatePath("/admin");
  revalidatePath("/student/registration");
  revalidatePath("/student/timetable");
  revalidatePath("/doctor/courses");
  return { success: "Course deleted." };
}

export async function addScheduleSlotAction(input: z.infer<typeof scheduleSlotSchema>) {
  await requireRole(["ADMIN"]);
  const parsed = scheduleSlotSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid schedule slot" };
  }

  const course = await prisma.course.findUnique({ where: { id: parsed.data.courseId } });
  if (!course) return { error: "Course not found" };

  const start = parseTimeToMinutes(parsed.data.startTime);
  const end = parseTimeToMinutes(parsed.data.endTime);
  if (start === null || end === null || start >= end) {
    return { error: "Enter a valid start and end time with the end after the start." };
  }

  const sameDaySlots = await prisma.scheduleSlot.findMany({
    where: { dayOfWeek: parsed.data.dayOfWeek },
    include: { course: { select: { academicYear: true, semesterNumber: true, doctorId: true } } },
  });
  const conflictingSlot = sameDaySlots.find((slot) => {
    const existingStart = parseTimeToMinutes(slot.startTime);
    const existingEnd = parseTimeToMinutes(slot.endTime);
    if (
      existingStart === null ||
      existingEnd === null ||
      !hasTimeOverlap(start, end, existingStart, existingEnd)
    ) {
      return false;
    }

    return (
      (slot.course.academicYear === course.academicYear &&
        slot.course.semesterNumber === course.semesterNumber) ||
      slot.course.doctorId === course.doctorId ||
      slot.room.trim().toLowerCase() === parsed.data.room.trim().toLowerCase()
    );
  });
  if (conflictingSlot) {
    return { error: "This time overlaps an existing cohort, instructor, or room schedule." };
  }

  await prisma.scheduleSlot.create({
    data: {
      courseId: course.id,
      dayOfWeek: parsed.data.dayOfWeek,
      startTime: parsed.data.startTime,
      endTime: parsed.data.endTime,
      sessionType: parsed.data.sessionType,
      room: parsed.data.room,
      academicYear: course.academicYear,
      semesterNumber: course.semesterNumber,
    },
  });

  revalidatePath("/admin/schedules");
  revalidatePath("/student/timetable");
  return { success: "Weekly schedule slot added." };
}

export async function deleteScheduleSlotAction(slotId: string) {
  await requireRole(["ADMIN"]);
  const slot = await prisma.scheduleSlot.findUnique({ where: { id: slotId }, select: { id: true } });
  if (!slot) return { error: "Schedule slot not found." };

  await prisma.scheduleSlot.delete({ where: { id: slotId } });
  revalidatePath("/admin/schedules");
  revalidatePath("/student/timetable");
  revalidatePath("/doctor");
  return { success: "Schedule slot removed." };
}

export async function addFinalExamSlotAction(input: z.infer<typeof finalExamSlotSchema>) {
  await requireRole(["ADMIN"]);
  const parsed = finalExamSlotSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid exam schedule" };
  }

  const course = await prisma.course.findUnique({
    where: { id: parsed.data.courseId },
    select: { id: true, academicYear: true, semesterNumber: true },
  });
  if (!course) return { error: "Course not found." };

  const examDate = new Date(parsed.data.examDate);
  if (Number.isNaN(examDate.getTime())) {
    return { error: "Invalid exam date." };
  }

  const timeRange = parseTimeRange(parsed.data.timeSlot);
  if (!timeRange) {
    return { error: "Enter a valid exam time range, such as 10:00 AM - 12:00 PM." };
  }

  const dayStart = new Date(examDate);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const sameDayExams = await prisma.finalExamSchedule.findMany({
    where: { examDate: { gte: dayStart, lt: dayEnd } },
    include: { course: { select: { academicYear: true, semesterNumber: true } } },
  });
  const conflictingExam = sameDayExams.find((scheduled) => {
    if (scheduled.courseId === course.id) return true;
    const existingRange = parseTimeRange(scheduled.timeSlot);
    if (
      !existingRange ||
      !hasTimeOverlap(timeRange.start, timeRange.end, existingRange.start, existingRange.end)
    ) {
      return false;
    }

    return (
      (scheduled.course.academicYear === course.academicYear &&
        scheduled.course.semesterNumber === course.semesterNumber) ||
      scheduled.hall.trim().toLowerCase() === parsed.data.hall.trim().toLowerCase()
    );
  });
  if (conflictingExam) {
    return { error: "This time overlaps an existing cohort or hall final exam." };
  }

  await prisma.finalExamSchedule.create({
    data: {
      courseId: parsed.data.courseId,
      examDate,
      timeSlot: parsed.data.timeSlot,
      hall: parsed.data.hall,
    },
  });

  revalidatePath("/admin/schedules");
  revalidatePath("/student/exams");
  return { success: "Final exam hall scheduled." };
}

export async function deleteFinalExamSlotAction(id: string) {
  await requireRole(["ADMIN"]);
  const slot = await prisma.finalExamSchedule.findUnique({ where: { id }, select: { id: true } });
  if (!slot) return { error: "Final exam entry not found." };

  await prisma.finalExamSchedule.delete({ where: { id } });
  revalidatePath("/admin/schedules");
  revalidatePath("/student/exams");
  return { success: "Final exam entry removed." };
}
