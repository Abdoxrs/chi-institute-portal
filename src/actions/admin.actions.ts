"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  courseAdminSchema,
  finalExamSlotSchema,
  scheduleSlotSchema,
} from "@/lib/validation";

export async function unlockStudentRegistrationAction(input: {
  studentId: string;
  academicYear: number;
  semesterNumber: number;
}): Promise<{ success?: string; error?: string }> {
  const admin = await requireRole(["ADMIN"]);

  await prisma.semesterRegistrationLock.upsert({
    where: {
      studentId_academicYear_semesterNumber: {
        studentId: input.studentId,
        academicYear: input.academicYear,
        semesterNumber: input.semesterNumber,
      },
    },
    update: {
      isLocked: false,
      unlockedByAdminId: admin.id,
    },
    create: {
      studentId: input.studentId,
      academicYear: input.academicYear,
      semesterNumber: input.semesterNumber,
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
  if (input.newPassword.length < 6) {
    return { error: "Password must be at least 6 characters." };
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 10);
  await prisma.user.update({
    where: { id: input.userId },
    data: { passwordHash },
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

  if (id) {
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
    const exists = await prisma.course.findUnique({ where: { code } });
    if (exists) return { error: `Course code ${code} already exists.` };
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

  revalidatePath("/admin/courses");
  revalidatePath("/admin");
  revalidatePath("/student/registration");
  revalidatePath("/doctor/courses");
  return { success: id ? "Course updated." : "Course created." };
}

export async function deleteCourseAdminAction(
  courseId: string
): Promise<{ success?: string; error?: string }> {
  await requireRole(["ADMIN"]);
  await prisma.course.delete({ where: { id: courseId } });
  revalidatePath("/admin/courses");
  revalidatePath("/admin");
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
  await prisma.scheduleSlot.delete({ where: { id: slotId } });
  revalidatePath("/admin/schedules");
  revalidatePath("/student/timetable");
  return { success: "Schedule slot removed." };
}

export async function addFinalExamSlotAction(input: z.infer<typeof finalExamSlotSchema>) {
  await requireRole(["ADMIN"]);
  const parsed = finalExamSlotSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid exam schedule" };
  }

  await prisma.finalExamSchedule.create({
    data: {
      courseId: parsed.data.courseId,
      examDate: new Date(parsed.data.examDate),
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
  await prisma.finalExamSchedule.delete({ where: { id } });
  revalidatePath("/admin/schedules");
  revalidatePath("/student/exams");
  return { success: "Final exam entry removed." };
}
