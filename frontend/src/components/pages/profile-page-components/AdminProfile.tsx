"use client";

import { useSession } from "next-auth/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetProfileQuery, useGetUserRolesAndPermissionsQuery } from "@/redux/api/userApi";
import { getFileUrl } from "@/utils/fileUrl";
import ChangePasswordCard from "./ChangePasswordCard";

const formatDate = (value?: string | null, withTime = false) => {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
};

const imageSrc = (path?: string | null) =>
  !path ? "" : /^(https?:|data:|blob:)/.test(path) ? path : getFileUrl(path);

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 border-t border-slate-100 py-3 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 break-words text-right text-[#0B2A40]">{value}</dd>
    </div>
  );
}

export default function AdminProfile() {
  const { data: session } = useSession();
  const { data: profile } = useGetProfileQuery();
  const { data: rolePerms } = useGetUserRolesAndPermissionsQuery();
  const user = session?.user;

  if (!user) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-[220px] w-full rounded-2xl" />
        <div className="flex flex-wrap gap-6">
          <Skeleton className="h-[300px] flex-[1_1_340px] rounded-2xl" />
          <Skeleton className="h-[300px] flex-[2_1_520px] rounded-2xl" />
        </div>
      </div>
    );
  }

  const p = (profile ?? {}) as Partial<NonNullable<typeof profile>>;
  const name = p.full_name || user.name || "User";
  const email = p.email || user.email || "—";
  const initials =
    name
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";
  const roles = rolePerms?.roles ?? [];

  return (
    <div className="space-y-6 text-[#0B2A40]">
      {/* Cover banner */}
      <section className="overflow-hidden rounded-2xl border border-[#ECE4CC] bg-white">
        <div className="h-24 bg-[#C9A227] sm:h-28" aria-hidden="true" />
        <div className="-mt-12 flex flex-wrap items-end gap-5 px-6 pb-6 sm:px-8">
          <Avatar className="h-28 w-28 border-4 border-white shadow-md">
            <AvatarImage src={imageSrc(p.profile_image || user.profile_image || user.image)} alt={name} />
            <AvatarFallback className="bg-[#FBF6E6] text-4xl font-semibold text-[#8C6A0A]">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-[220px] flex-1 flex-col gap-1.5 pb-1">
            <h2 className="text-2xl font-bold">{name}</h2>
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              {roles.map((r) => (
                <span
                  key={r}
                  className="rounded-full border border-[#ECE4CC] bg-[#FBF6E6] px-2.5 py-0.5 text-xs font-semibold text-[#7A5C08]"
                >
                  {r}
                </span>
              ))}
              <span className="break-all">{email}</span>
            </div>
          </div>
          <dl className="flex flex-wrap gap-6 pb-1.5 text-[13px]">
            <div>
              <dt className="text-slate-500">Last sign-in</dt>
              <dd className="mt-0.5 font-semibold">{formatDate(p.last_login_at, true)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Member since</dt>
              <dd className="mt-0.5 font-semibold">{formatDate(p.created_at)}</dd>
            </div>
          </dl>
        </div>
      </section>

      <div className="flex flex-wrap items-start gap-6">
        {/* Account details */}
        <section className="min-w-0 flex-[1_1_340px] rounded-2xl border border-slate-200 bg-white p-6">
          <h3 className="text-[17px] font-semibold">Account details</h3>
          <p className="mb-4 mt-1 text-[13px] text-slate-500">Ask an administrator to change your name or role.</p>
          <dl>
            <DetailRow label="Full name" value={name} />
            <DetailRow label="Email" value={email} />
            <DetailRow label="Phone" value={p.phone_number || user.phone_number || "—"} />
            <DetailRow label="Role" value={roles.join(", ") || "—"} />
            <DetailRow label="Password last changed" value={formatDate(p.password_changed_at)} />
          </dl>
        </section>

        {/* Change password */}
        <div className="min-w-0 flex-[2_1_520px]">
          <ChangePasswordCard />
        </div>
      </div>
    </div>
  );
}
