import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { getRoleHomePath } from "@/lib/utils";
import { LoginClient, type DemoAccountItem } from "@/components/auth/login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const existing = await getCurrentUser();
  if (existing) {
    redirect(getRoleHomePath(existing.role));
  }

  const users = await prisma.user.findMany({
    include: {
      studentProfile: true,
      doctorProfile: true,
    },
    orderBy: [{ role: "asc" }, { academicId: "asc" }],
  });

  const demoAccounts: DemoAccountItem[] = users.map((u) => {
    let tag = "Institute Admin";
    if (u.role === "STUDENT" && u.studentProfile) {
      tag = `Year ${u.studentProfile.academicYear} Sem ${u.studentProfile.currentSemester}`;
    } else if (u.role === "DOCTOR" && u.doctorProfile) {
      tag = u.doctorProfile.title;
    }
    return {
      academicId: u.academicId,
      name: u.name,
      email: u.email,
      role: u.role,
      tag,
    };
  });

  return <LoginClient demoAccounts={demoAccounts} />;
}
