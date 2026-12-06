import { requireAuth } from "@/lib/auth";
import { PortalShell } from "@/components/layout/portal-shell";

export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireAuth();

  let subtitle = "Institute Administration";
  if (user.role === "STUDENT" && user.studentProfile) {
    subtitle = `Year ${user.studentProfile.academicYear} • Sem ${user.studentProfile.currentSemester} (${user.studentProfile.department})`;
  } else if (user.role === "DOCTOR" && user.doctorProfile) {
    subtitle = user.doctorProfile.title;
  }

  return (
    <PortalShell
      user={{
        name: user.name,
        academicId: user.academicId,
        email: user.email,
        role: user.role,
        avatarUrl: user.avatarUrl,
        subtitle,
      }}
    >
      {children}
    </PortalShell>
  );
}
