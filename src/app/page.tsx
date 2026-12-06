import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getRoleHomePath } from "@/lib/utils";

export default async function HomePage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  redirect(getRoleHomePath(user.role));
}
