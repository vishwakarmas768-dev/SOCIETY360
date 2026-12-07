"use client";

import { useState } from "react";
import { signOutAction } from "@/app/actions/auth";
import {
  Activity, ArrowDownRight, ArrowUpRight, Bell, Building2, CalendarDays,
  ChevronDown, CircleHelp, ClipboardList, CreditCard, FileBarChart,
  LayoutDashboard, LifeBuoy, LogOut, Menu, Search, Settings, ShieldCheck,
  Users, Wallet, X, MoreHorizontal, Plus, Clock3, CheckCircle2, AlertCircle
} from "lucide-react";

type NavItem = { label: string; icon: typeof LayoutDashboard; group: string };

const navItems: NavItem[] = [
  { label: "Dashboard", icon: LayoutDashboard, group: "OVERVIEW" },
  { label: "Society Management", icon: Building2, group: "MANAGEMENT" },
  { label: "User Management", icon: Users, group: "MANAGEMENT" },
  { label: "Employee Management", icon: ShieldCheck, group: "MANAGEMENT" },
  { label: "Subscriptions & Commission", icon: CreditCard, group: "MANAGEMENT" },
  { label: "Financial Overview", icon: Wallet, group: "OPERATIONS" },
  { label: "Service Requests", icon: LifeBuoy, group: "OPERATIONS" },
  { label: "Vendor Management", icon: ClipboardList, group: "OPERATIONS" },
  { label: "Reports & MIS", icon: FileBarChart, group: "INSIGHTS" },
  { label: "Documents", icon: ClipboardList, group: "INSIGHTS" },
  { label: "Notifications", icon: Bell, group: "SYSTEM" },
  { label: "Audit Logs", icon: Activity, group: "SYSTEM" },
  { label: "Settings", icon: Settings, group: "SYSTEM" }
];

export type SocietyRecord = {
  id: string;
  name: string;
  city: string | null;
  state: string | null;
  status: "onboarding" | "active" | "suspended" | "archived";
  service_start_date: string | null;
};

type DashboardClientProps = { societies: SocietyRecord[] };

const formatDate = (value: string | null) => {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(value));
};

const statusLabel = (value: SocietyRecord["status"]) => ({
  active: "Active",
  onboarding: "Onboarding",
  suspended: "Suspended",
  archived: "Archived",
}[value]);
