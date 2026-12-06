import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { AdminUsersClient, type AdminUserRow } from "@/components/admin/users-client";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requireRole(["ADMIN"]);

  const users = await prisma.user.findMany({
    include: {
      studentProfile: true,
      doctorProfile: true,
      registrationLocks: true,
    },
    orderBy: [{ role: "asc" }, { academicId: "asc" }],
  });

  const rows: AdminUserRow[] = users.map((u) => {
    let subtitle = "System Administrator";
    let studentTerm: AdminUserRow["studentTerm"] = null;

    if (u.role === "STUDENT" && u.studentProfile) {
      const { academicYear, currentSemester, batch } = u.studentProfile;
      subtitle = `Year ${academicYear} • Sem ${currentSemester} (Batch ${batch})`;
      const lock = u.registrationLocks.find(
        (l) => l.academicYear === academicYear && l.semesterNumber === currentSemester
      );
      studentTerm = {
        academicYear,
        currentSemester,
        isLocked: Boolean(lock?.isLocked),
      };
    } else if (u.role === "DOCTOR" && u.doctorProfile) {
      subtitle = u.doctorProfile.title;
    }

    return {
      id: u.id,
      academicId: u.academicId,
      name: u.name,
      email: u.email,
      role: u.role,
      subtitle,
      studentTerm,
    };
  });

  return <AdminUsersClient users={rows} />;
}
