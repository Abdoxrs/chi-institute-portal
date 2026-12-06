"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Award,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardCheck,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Menu,
  ShieldCheck,
  Users,
  Video,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { UserProfileMenu } from "./user-profile-menu";

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
}

interface PortalShellProps {
  user: {
    name: string;
    academicId: string;
    email: string;
    role: string;
    avatarUrl: string | null;
    subtitle: string;
  };
  children: React.ReactNode;
}

function getNavItems(role: string): NavItem[] {
  if (role === "ADMIN") {
    return [
      { href: "/admin", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
      { href: "/admin/users", label: "User & Lock Control", icon: <Users className="w-4 h-4" /> },
      { href: "/admin/courses", label: "Curriculum & Courses", icon: <BookOpen className="w-4 h-4" /> },
      { href: "/admin/schedules", label: "Master Schedules", icon: <CalendarDays className="w-4 h-4" /> },
    ];
  }
  if (role === "DOCTOR") {
    return [
      { href: "/doctor", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
      { href: "/doctor/courses", label: "Courses & Materials", icon: <BookOpen className="w-4 h-4" /> },
      { href: "/doctor/grading", label: "Sheet Review & Grades", icon: <CheckSquare className="w-4 h-4" /> },
      { href: "/doctor/exams", label: "Online Exams", icon: <FileCheck2 className="w-4 h-4" /> },
      { href: "/doctor/attendance", label: "Attendance", icon: <ClipboardCheck className="w-4 h-4" /> },
    ];
  }
  return [
    { href: "/student", label: "Dashboard", icon: <LayoutDashboard className="w-4 h-4" /> },
    { href: "/student/registration", label: "Course Registration", icon: <BookOpen className="w-4 h-4" /> },
    { href: "/student/lectures", label: "Lectures & Sheets", icon: <Video className="w-4 h-4" /> },
    { href: "/student/exams", label: "Online Exams", icon: <FileText className="w-4 h-4" /> },
    { href: "/student/timetable", label: "Timetable", icon: <CalendarDays className="w-4 h-4" /> },
    { href: "/student/results", label: "Academic Results", icon: <Award className="w-4 h-4" /> },
  ];
}

export function PortalShell({ user, children }: PortalShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const navItems = getNavItems(user.role);

  const portalLabel =
    user.role === "ADMIN"
      ? "Admin Panel"
      : user.role === "DOCTOR"
      ? "Doctor Portal"
      : "Student Portal";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-950 text-white">
      <div className="px-5 py-4 border-b border-slate-800/80">
        <div className="text-[11px] font-bold uppercase tracking-widest text-indigo-400">
          {portalLabel}
        </div>
        <p className="text-xs text-slate-400 mt-0.5 truncate">{user.subtitle}</p>
      </div>
      <nav className="flex-1 py-3 space-y-1 px-3 overflow-y-auto">
        {navItems.map((item) => {
          const active =
            item.href === "/student" || item.href === "/doctor" || item.href === "/admin"
              ? pathname === item.href
              : pathname.startsWith(item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-all",
                active
                  ? "bg-indigo-600/20 text-white font-semibold border border-indigo-500/30 shadow-xs"
                  : "text-slate-300 hover:bg-slate-900 hover:text-white"
              )}
            >
              <span className={active ? "text-indigo-400" : "text-slate-400"}>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t border-slate-800/80 text-xs text-slate-500 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        <span>CHI Institute • CS Dept</span>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      {/* Top Header Bar */}
      <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800 px-4 lg:px-6 h-16 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="lg:hidden p-2 rounded-lg text-slate-300 hover:bg-slate-800 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/" className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center shadow-sm">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-white">CHI Institute</span>
              <span className="hidden sm:inline-block ml-2 text-xs text-slate-400 font-medium">
                Academic Portal
              </span>
            </div>
          </Link>
        </div>

        <UserProfileMenu user={user} />
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-800">
          <div className="sticky top-16 h-[calc(100vh-4rem)]">{sidebarContent}</div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileOpen(false)}
            />
            <div className="relative w-64 max-w-xs h-full z-10 shadow-2xl">
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              {sidebarContent}
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
