import { Suspense } from "react";
import { requireAuth } from "@/lib/auth";
import { ProfileClient } from "@/components/profile/profile-client";

export default async function ProfilePage() {
  const user = await requireAuth();

  let department = "Computer Science";
  let metaLine = "Institute Administration";

  if (user.role === "STUDENT" && user.studentProfile) {
    department = user.studentProfile.department;
    metaLine = `Year ${user.studentProfile.academicYear} • Semester ${user.studentProfile.currentSemester} (Batch ${user.studentProfile.batch})`;
  } else if (user.role === "DOCTOR" && user.doctorProfile) {
    department = user.doctorProfile.department;
    metaLine = `${user.doctorProfile.title}${user.doctorProfile.officeRoom ? ` • ${user.doctorProfile.officeRoom}` : ""}`;
  }

  return (
    <Suspense fallback={<div className="p-8 text-slate-500">Loading profile...</div>}>
      <ProfileClient
        user={{
          academicId: user.academicId,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          avatarUrl: user.avatarUrl,
          bio: user.bio,
          department,
          metaLine,
        }}
      />
    </Suspense>
  );
}
