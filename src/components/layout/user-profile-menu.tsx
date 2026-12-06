"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, KeyRound, LogOut, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { getUploadDownloadUrl } from "@/lib/upload-url";

interface UserProfileMenuProps {
  user: {
    name: string;
    academicId: string;
    email: string;
    role: string;
    avatarUrl: string | null;
  };
}

export function UserProfileMenu({ user }: UserProfileMenuProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const router = useRouter();

  React.useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast.success("Signed out successfully");
    router.push("/login");
    router.refresh();
  }

  const initials = user.name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();

  const roleBadgeVariant =
    user.role === "ADMIN" ? "indigo" : user.role === "DOCTOR" ? "emerald" : "sky";

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-3 rounded-xl px-2.5 py-1.5 hover:bg-slate-800/80 transition cursor-pointer"
      >
        {user.avatarUrl ? (
          <Image
            src={getUploadDownloadUrl(user.avatarUrl)}
            alt={user.name}
            width={36}
            height={36}
            unoptimized
            className="w-9 h-9 rounded-full object-cover border border-slate-600"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center border border-indigo-400/50">
            {initials || "U"}
          </div>
        )}
        <div className="hidden sm:flex flex-col items-start text-left">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-white leading-tight">{user.name}</span>
            <Badge variant={roleBadgeVariant} className="text-[10px] py-0 px-2">
              {user.role}
            </Badge>
          </div>
          <span className="text-xs text-slate-400">{user.academicId}</span>
        </div>
        <ChevronDown className="w-4 h-4 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-xl border border-slate-200 py-2 z-50 text-slate-800">
          <div className="px-4 py-2.5 border-b border-slate-100">
            <p className="text-sm font-bold text-slate-900 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 truncate">{user.email}</p>
          </div>

          <Link
            href="/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-slate-50 text-slate-700 transition"
          >
            <UserIcon className="w-4 h-4 text-slate-500" />
            <span>My Profile</span>
          </Link>

          <Link
            href="/profile?tab=security"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2.5 px-4 py-2.5 text-sm hover:bg-slate-50 text-slate-700 transition"
          >
            <KeyRound className="w-4 h-4 text-slate-500" />
            <span>Account & Password Settings</span>
          </Link>

          <div className="my-1 border-t border-slate-100" />

          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50 transition cursor-pointer font-medium"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </div>
      )}
    </div>
  );
}
