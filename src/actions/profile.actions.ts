"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { changePasswordSchema, updateProfileSchema } from "@/lib/validation";
import { removeUnreferencedUpload } from "@/lib/upload-files";

export async function updateProfileAction(input: {
  name: string;
  email: string;
  phone?: string;
  bio?: string;
  avatarUrl?: string;
}) {
  const user = await requireAuth();
  const parsed = updateProfileSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid profile input" };
  }

  const emailTaken = await prisma.user.findFirst({
    where: {
      email: parsed.data.email.toLowerCase(),
      NOT: { id: user.id },
    },
  });
  if (emailTaken) {
    return { error: "That email address is already in use by another account." };
  }

  await prisma.user.update({
    where: { id: user.id },
    data: {
      name: parsed.data.name,
      email: parsed.data.email.toLowerCase(),
      phone: parsed.data.phone || null,
      bio: parsed.data.bio || null,
      avatarUrl: parsed.data.avatarUrl || null,
    },
  });
  if (user.avatarUrl && user.avatarUrl !== parsed.data.avatarUrl) {
    await removeUnreferencedUpload(user.avatarUrl);
  }

  revalidatePath("/profile");
  revalidatePath("/student");
  revalidatePath("/doctor");
  revalidatePath("/admin");
  return { success: "Profile updated successfully." };
}

export async function changePasswordAction(input: {
  currentPassword: string;
  newPassword: string;
}) {
  const sessionUser = await requireAuth();
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid password input" };
  }

  const dbUser = await prisma.user.findUnique({ where: { id: sessionUser.id } });
  if (!dbUser) return { error: "Account not found" };

  const valid = await bcrypt.compare(parsed.data.currentPassword, dbUser.passwordHash);
  if (!valid) {
    return { error: "Current password is incorrect." };
  }

  const newHash = await bcrypt.hash(parsed.data.newPassword, 10);
  await prisma.user.update({
    where: { id: sessionUser.id },
    data: { passwordHash: newHash, sessionVersion: { increment: 1 } },
  });

  return { success: "Password changed successfully." };
}
