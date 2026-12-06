import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { DEMO_ACADEMIC_IDS, isDemoAccountPickerEnabled, isDemoModeEnabled } from "@/lib/demo";
import { getRoleHomePath } from "@/lib/utils";
import { LoginClient, type DemoAccountItem } from "@/components/auth/login-client";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const existing = await getCurrentUser();
  if (existing) {
    redirect(getRoleHomePath(existing.role));
  }

  const demoEnabled = isDemoModeEnabled();
  const demoAccountsVisible = demoEnabled || isDemoAccountPickerEnabled();
  const users = demoAccountsVisible
    ? await prisma.user.findMany({
        where: { academicId: { in: [...DEMO_ACADEMIC_IDS] } },
        select: {
          academicId: true,
          name: true,
          email: true,
          role: true,
          studentProfile: { select: { academicYear: true, currentSemester: true } },
          doctorProfile: { select: { title: true } },
        },
        orderBy: [{ role: "asc" }, { academicId: "asc" }],
      })
    : [];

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

  return <LoginClient demoAccounts={demoAccounts} demoAccountsVisible={demoAccountsVisible} />;
}
