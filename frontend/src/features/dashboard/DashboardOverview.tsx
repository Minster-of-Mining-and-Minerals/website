"use client";

// Admin dashboard. Each fact is shown once:
//  1. Needs your attention – count cards
//  2. How the news is read
//  3. Upcoming events

import React, { useMemo, useState } from "react";
import { useSession } from "next-auth/react";
import { AlertTriangle, ImageIcon, Loader2, MessageSquare, Plus, RefreshCw, ThumbsDown, ThumbsUp } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { getImageUrl } from "@/utils/fileUrl";
import { ComponentGuard } from "@/components/auth/ComponentGuard";
import {
    useGetDashboardOverviewQuery,
    type DashboardRange,
    type Trend,
} from "@/redux/api/dashboardApi";

/* ---------------- helpers ---------------- */

const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

const dateTime = (iso: string) =>
    new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

const panel = "rounded-2xl border border-[#E6E8EC] bg-white";
const row = "border-t border-[#EEF0F3] py-2.5 text-[#0B2A40] hover:bg-[#FAFAFB]";
function PanelHead({ title, badge, link, linkText = "All →", extra }: { title: string; badge?: React.ReactNode; link?: string; linkText?: string; extra?: React.ReactNode }) {
    return (
        <div className="mb-1.5 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-base font-semibold">
                {title}
                {badge}
            </h2>
            {extra}
            {link && (
                <Link href={link} className="flex-none text-[13px] text-[#8C6A0A] hover:text-[#6B5108]">
                    {linkText}
                </Link>
            )}
        </div>
    );
}

const Empty = ({ children }: { children: React.ReactNode }) => (
    <p className="border-t border-[#EEF0F3] py-6 text-center text-sm text-[#6B7480]">{children}</p>
);

function TrendText({ t }: { t: Trend }) {
    if (t.change === null) return <span className="text-xs text-[#6B7480]">nothing to compare yet</span>;
    const same = t.change === 0;
    const up = t.change > 0;
    return (
        <span className={cn("text-xs font-semibold", same ? "text-[#55606B]" : up ? "text-[#1F6B3A]" : "text-[#B42318]")}>
            {same ? "same" : `${up ? "+" : "−"}${Math.abs(t.change)}%`} <span className="font-normal text-[#6B7480]">vs previous period</span>
        </span>
    );
}


/* ---------------- page ---------------- */

export default function DashboardOverview() {
    const { data: session } = useSession();
    const [range, setRange] = useState<DashboardRange>(30);
    const { data, isLoading, isFetching, isError, refetch } = useGetDashboardOverviewQuery(range);

    const firstName = (session?.user?.name || "").split(" ")[0];
    const hour = new Date().getHours();
    const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
    const today = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

    const maxReaders = useMemo(() => Math.max(1, ...(data?.performance.readersPerDay.map((d) => d.readers) ?? [1])), [data]);

    if (isLoading) {
        return (
            <div className="flex justify-center p-16">
                <Loader2 className="h-8 w-8 animate-spin text-[#8C6A0A]" />
            </div>
        );
    }

    if (isError || !data) {
        return (
            <div className={cn(panel, "flex flex-col items-center gap-3 p-12 text-center")}>
                <AlertTriangle className="h-8 w-8 text-[#9A5B00]" />
                <p className="text-sm text-[#55606B]">The dashboard could not be loaded.</p>
                <button
                    type="button"
                    onClick={() => refetch()}
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[#D5D9DF] px-4 text-sm hover:bg-[#F6F7F9]"
                >
                    <RefreshCw className="h-4 w-4" /> Try again
                </button>
            </div>
        );
    }

    const { attention: at, performance: perf, events, users } = data;

    const attnCards = [
        { label: "Comments waiting", value: at.pendingComments, note: "to publish or delete", href: "/admin/news", warn: true },
        { label: "New messages", value: at.messagesThisWeek, note: "this week", href: "/admin/contacts", warn: false },
        { label: "Drafts", value: at.draftCount, note: "not published yet", href: "/admin/news", warn: false },
        {
            label: "Scheduled",
            value: at.scheduledCount,
            note: at.nextScheduledAt ? `next ${dateTime(at.nextScheduledAt)}` : "nothing scheduled",
            href: "/admin/news",
            warn: false,
        },
        { label: "Closing this week", value: at.closingSoon, note: "tenders and vacancies", href: "/admin/tenders", warn: true },
        ...(users ? [{ label: "Users", value: users.active + users.inactive, note: `${users.active} active · ${users.inactive} turned off`, href: "/admin/users", warn: false }] : []),
    ];

    const summary = [
        { label: "published", value: perf.published },
        { label: "likes", value: perf.likes },
        { label: "comments", value: perf.comments },
    ];
    const topReaders = Math.max(1, ...perf.topArticles.map((t) => t.readers));

    const seg = (on: boolean) =>
        cn("h-8 rounded-lg px-3 text-[13px] transition", on ? "bg-[#8C6A0A] font-semibold text-white" : "text-[#3A4652] hover:bg-white");

    return (
        <main className="flex flex-col gap-5 pb-12 text-[#0B2A40]">
            {/* ---------- header ---------- */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="text-[13px] text-[#6B7480]">{today}</p>
                    <h1 className="mt-1 text-[26px] font-bold">
                        {greeting}
                        {firstName ? `, ${firstName}` : ""}
                    </h1>
                </div>
                <ComponentGuard anyPermissions={["NEWS:CREATE"]}>
                    <Link
                        href="/admin/news/create"
                        className="inline-flex h-11 items-center gap-1.5 rounded-[10px] bg-[#8C6A0A] px-4 text-sm font-semibold text-white hover:bg-[#6B5108]"
                    >
                        <Plus className="h-4 w-4" /> Add news
                    </Link>
                </ComponentGuard>
            </div>

            {/* ---------- 1. needs your attention ---------- */}
            <section aria-labelledby="attn" className="flex flex-col gap-2.5">
                <h2 id="attn" className="text-[15px] font-semibold">
                    Needs your attention
                </h2>
                <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                    {attnCards.map((c) => (
                        <Link
                            key={c.label}
                            href={c.href}
                            className={cn(
                                "flex flex-col gap-1 rounded-2xl border px-4 py-3.5 transition hover:shadow-sm",
                                c.warn && c.value > 0 ? "border-[#F5C9A8] bg-[#FFF7F0]" : "border-[#E6E8EC] bg-white"
                            )}
                        >
                            <span className="text-xs text-[#55606B]">{c.label}</span>
                            <span className={cn("text-[26px] font-bold leading-tight", c.warn && c.value > 0 && "text-[#9A3412]")}>{c.value}</span>
                            <span className="truncate text-xs text-[#6B7480]">{c.note}</span>
                        </Link>
                    ))}
                </div>
            </section>

            {/* ---------- 2. how the news is read ---------- */}
            <section className={cn(panel, "flex flex-col gap-4 px-5 py-4 sm:px-6")}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-base font-semibold">
                        How the news is read
                        {isFetching && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8C6A0A]" />}
                    </h2>
                    <div role="group" aria-label="Time range" className="flex gap-1 rounded-[10px] bg-[#F6F7F9] p-[3px]">
                        {([7, 30, 90] as DashboardRange[]).map((r) => (
                            <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={seg(range === r)}>
                                {r} days
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
                    {/* summary */}
                    <div className="flex flex-col gap-3.5 rounded-[14px] border border-[#E6E8EC] p-[18px]">
                        <span className="text-xs text-[#55606B]">News readers · last {range} days</span>
                        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                            <span className="text-[40px] font-bold leading-none">{perf.readers.value.toLocaleString()}</span>
                            <TrendText t={perf.readers} />
                        </div>
                        <div>
                            <div
                                className="flex h-16 items-end gap-[2px]"
                                role="img"
                                aria-label={`News readers per day over the last ${range} days, ${perf.readers.value} in total`}
                            >
                                {perf.readersPerDay.map((d, i) => (
                                    <span
                                        key={d.date}
                                        title={`${shortDate(d.date)}: ${d.readers} reader${d.readers === 1 ? "" : "s"}`}
                                        className={cn("flex-1 rounded-t-[2px]", i === perf.readersPerDay.length - 1 ? "bg-[#8C6A0A]" : "bg-[#E2CF8C]")}
                                        style={{ height: `${d.readers ? Math.max(4, (d.readers / maxReaders) * 100) : 0}%` }}
                                    />
                                ))}
                            </div>
                            <div className="mt-1 flex justify-between border-t border-[#E6E8EC] pt-1 text-[11px] text-[#6B7480]">
                                <span>{perf.readersPerDay[0] && shortDate(perf.readersPerDay[0].date)}</span>
                                <span>Readers per day</span>
                                <span>Today</span>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 border-t border-[#EEF0F3] pt-3">
                            {summary.map((s) => (
                                <div key={s.label} className="flex flex-col gap-0.5">
                                    <span className="text-xl font-bold">{s.value.toLocaleString()}</span>
                                    <span className="text-[11px] text-[#55606B]">{s.label}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* leaderboard */}
                    <div className="flex min-w-0 flex-col">
                        <div className="flex items-baseline justify-between gap-3.5 pb-1.5">
                            <h3 className="text-[13px] font-semibold">Most read articles</h3>
                            <span className="grid grid-cols-3 text-right text-xs text-[#6B7480]" aria-hidden="true">
                                {[
                                    ["Likes", ThumbsUp],
                                    ["Dislikes", ThumbsDown],
                                    ["Comments", MessageSquare],
                                ].map(([label, Icon]) => {
                                    const I = Icon as typeof ThumbsUp;
                                    return (
                                        <span key={label as string} className="flex w-12 justify-end sm:w-16">
                                            <I className="h-3.5 w-3.5 sm:hidden" />
                                            <span className="hidden sm:inline">{label as string}</span>
                                        </span>
                                    );
                                })}
                            </span>
                        </div>
                        {perf.topArticles.length ? (
                            <ol>
                                {perf.topArticles.map((t, i) => {
                                    const img = t.cover ? getImageUrl(t.cover, "thumb") : "";
                                    return (
                                        <li key={t.news_id} className="flex items-center gap-3.5 border-t border-[#EEF0F3] py-2.5">
                                            <span className="relative hidden aspect-video w-24 flex-none overflow-hidden rounded-lg bg-[#EEF0F3] sm:block">
                                                {img ? (
                                                    // eslint-disable-next-line @next/next/no-img-element
                                                    <img src={img} alt="" className="h-full w-full object-cover" loading="lazy" />
                                                ) : (
                                                    <ImageIcon className="absolute left-1/2 top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 text-[#B0B6BE]" />
                                                )}
                                                <span className="absolute left-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#0B2A40] text-[11px] font-bold text-white">
                                                    {i + 1}
                                                </span>
                                            </span>
                                            <span className="flex w-5 flex-none justify-center text-[13px] font-bold text-[#6B7480] sm:hidden">{i + 1}</span>
                                            <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                                                <Link href={`/admin/news/${t.news_id}`} className="line-clamp-2 text-[13px] font-semibold leading-snug text-[#0B2A40] hover:text-[#8C6A0A]">
                                                    {t.title}
                                                </Link>
                                                <span className="flex items-center gap-2">
                                                    <span className="h-1 max-w-[240px] flex-1 overflow-hidden rounded-full bg-[#F1F3F5]">
                                                        <span className="block h-full rounded-full bg-[#8C6A0A]" style={{ width: `${(t.readers / topReaders) * 100}%` }} />
                                                    </span>
                                                    <span className="whitespace-nowrap text-xs text-[#55606B]">
                                                        <b className="text-[#0B2A40]">{t.readers}</b> reader{t.readers === 1 ? "" : "s"}
                                                    </span>
                                                </span>
                                            </span>
                                            <span className="grid flex-none grid-cols-3 text-right text-[13px]">
                                                <span className="w-12 sm:w-16" title="Likes">{t.likes}</span>
                                                <span className="w-12 sm:w-16" title="Dislikes">{t.dislikes}</span>
                                                <Link
                                                    href={`/admin/news/feedbacks/${t.news_id}`}
                                                    title="Open comments"
                                                    className="w-12 text-[#0B2A40] hover:text-[#8C6A0A] sm:w-16"
                                                >
                                                    {t.comments}
                                                </Link>
                                            </span>
                                        </li>
                                    );
                                })}
                            </ol>
                        ) : (
                            <Empty>No one has read the news in the last {range} days.</Empty>
                        )}
                    </div>
                </div>
            </section>

            {/* ---------- 3. events ---------- */}
                <section className={cn(panel, "px-5 py-4")}>
                    <PanelHead title="Upcoming events" link="/admin/events" />
                    {events.length ? (
                        events.map((e) => {
                            const d = new Date(e.start);
                            return (
                                <Link key={e.id} href={`/admin/events/${e.id}`} className={cn(row, "flex items-center gap-3")}>
                                    <span className="w-12 flex-none rounded-[10px] bg-[#FBF6E6] py-1.5 text-center">
                                        <span className="block text-[11px] font-semibold uppercase text-[#8C6A0A]">{d.toLocaleDateString("en-GB", { month: "short" })}</span>
                                        <span className="block text-lg font-bold leading-tight">{d.getDate()}</span>
                                    </span>
                                    <span className="min-w-0">
                                        <span className="line-clamp-2 block text-[13px] font-semibold leading-snug">{e.title}</span>
                                        <span className="block truncate text-xs text-[#6B7480]">
                                            {[e.category, d.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit" }), e.location].filter(Boolean).join(" · ")}
                                        </span>
                                    </span>
                                </Link>
                            );
                        })
                    ) : (
                        <div className="border-t border-[#EEF0F3] py-6 text-center text-sm text-[#6B7480]">
                            No upcoming events.{" "}
                            <Link href="/admin/events/create" className="text-[#8C6A0A]">
                                Add one
                            </Link>{" "}
                            so the events page stays current.
                        </div>
                    )}
                </section>
        </main>
    );
}
