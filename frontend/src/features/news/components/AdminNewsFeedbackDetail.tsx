"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
    ArrowLeft,
    CheckCircle2,
    Clock,
    ExternalLink,
    Loader2,
    MessageSquare,
    Pencil,
    Search,
    Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { ComponentGuard } from "@/components/auth/ComponentGuard";
import {
    useDeleteFeedbackMutation,
    useGetNewsByIdQuery,
    useGetNewsFeedbacksQuery,
    useToggleFeedbackStatusMutation,
} from "@/redux/api/newsApi";
import type { NewsFeedback } from "@/redux/types/news";
import { formatDate, formatDateTime } from "@/utils/datetime";
import { extractExcerpt, extractHeadlineImage, extractTags } from "@/utils/newsMapper";

type Filter = "all" | "pending" | "published";

const statusVariant = (status: string) =>
    status === "published" ? "default" : status === "draft" ? "destructive" : "secondary";

export default function AdminNewsFeedbackDetail() {
    const params = useParams();
    const newsId = params.newsId as string;

    const { data: news, isLoading: isNewsLoading } = useGetNewsByIdQuery(newsId, { skip: !newsId });
    const { data: feedbacks = [], isLoading: isFeedbacksLoading } = useGetNewsFeedbacksQuery(
        { news_id: newsId, isAdmin: true },
        { skip: !newsId }
    );
    const [toggleStatus] = useToggleFeedbackStatusMutation();
    const [deleteFeedback, { isLoading: isDeleting }] = useDeleteFeedbackMutation();

    const [filter, setFilter] = useState<Filter>("all");
    const [search, setSearch] = useState("");
    const [togglingId, setTogglingId] = useState<string | null>(null);
    const [toDelete, setToDelete] = useState<NewsFeedback | null>(null);

    const publishedCount = feedbacks.filter((f) => f.is_published).length;
    const pendingCount = feedbacks.length - publishedCount;

    const shown = useMemo(() => {
        const q = search.trim().toLowerCase();
        return [...feedbacks]
            .filter((f) => (filter === "all" ? true : filter === "published" ? f.is_published : !f.is_published))
            .filter((f) => !q || f.fullname?.toLowerCase().includes(q) || f.thought?.toLowerCase().includes(q))
            .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at));
    }, [feedbacks, filter, search]);

    const handleToggle = async (f: NewsFeedback) => {
        setTogglingId(f.news_feedback_id);
        try {
            await toggleStatus(f.news_feedback_id).unwrap();
            toast.success(f.is_published ? "Feedback hidden from the public page" : "Feedback published");
        } catch {
            toast.error("Failed to update status");
        } finally {
            setTogglingId(null);
        }
    };

    const handleDelete = async () => {
        if (!toDelete) return;
        try {
            await deleteFeedback(toDelete.news_feedback_id).unwrap();
            toast.success("Feedback deleted");
            setToDelete(null);
        } catch {
            toast.error("Failed to delete feedback");
        }
    };

    if (isNewsLoading) {
        return (
            <div className="flex justify-center p-16">
                <Loader2 className="h-8 w-8 animate-spin text-[#8C6A0A]" />
            </div>
        );
    }

    const cover = news ? extractHeadlineImage(news.attachments || []) : null;
    const excerpt = news ? extractExcerpt(news.content, 260) : "";
    const tags = news ? extractTags(news.tag_links || []) : [];

    const filters: { key: Filter; label: string; count: number }[] = [
        { key: "all", label: "All", count: feedbacks.length },
        { key: "pending", label: "Pending", count: pendingCount },
        { key: "published", label: "Published", count: publishedCount },
    ];

    return (
        <div className="flex w-full flex-col gap-6 text-[#0B2A40]">
            <div>
                <Link
                    href="/admin/news"
                    className="inline-flex items-center gap-1.5 text-sm text-[#55606B] hover:text-[#0B2A40]"
                >
                    <ArrowLeft className="h-4 w-4" /> Back to news
                </Link>
                <h1 className="mt-2 text-2xl font-bold">Article feedback</h1>
                <p className="mt-1 text-sm text-[#55606B]">
                    Comments readers left on this article. Publish a comment to show it on the public page.
                </p>
            </div>

            {/* ---------- news summary ---------- */}
            {news ? (
                <section className="overflow-hidden rounded-2xl border border-[#E6E8EC] bg-white">
                    <div className="flex flex-col md:flex-row">
                        <div className="aspect-video w-full flex-none bg-gray-100 md:w-80">
                            {cover?.type === "image" ? (
                                <img src={cover.url} alt="" className="h-full w-full object-cover" />
                            ) : cover?.type === "video" ? (
                                <video src={cover.url} className="h-full w-full object-cover" muted playsInline />
                            ) : (
                                <div className="flex h-full items-center justify-center text-sm text-gray-400">No image</div>
                            )}
                        </div>
                        <div className="flex min-w-0 flex-1 flex-col gap-3 p-5 sm:p-6">
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant={statusVariant(news.status)}>
                                    {news.status.charAt(0).toUpperCase() + news.status.slice(1)}
                                </Badge>
                                {tags.slice(0, 3).map((t) => (
                                    <span key={t} className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-700">
                                        {t}
                                    </span>
                                ))}
                            </div>
                            <h2 className="text-xl font-bold leading-snug">{news.title}</h2>
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#55606B]">
                                {news.author && <span>By {news.author}</span>}
                                {news.published_at ? (
                                    <span>Published {formatDate(news.published_at)}</span>
                                ) : (
                                    <span>Created {formatDate(news.created_at)}</span>
                                )}
                            </div>
                            {excerpt && <p className="line-clamp-3 text-sm leading-relaxed text-gray-600">{excerpt}</p>}
                            <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                                <ComponentGuard anyPermissions={["NEWS:UPDATE"]}>
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={`/admin/news/${newsId}`}>
                                            <Pencil className="mr-1.5 h-4 w-4" /> Edit article
                                        </Link>
                                    </Button>
                                </ComponentGuard>
                                {news.status === "published" && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href={`/news/${newsId}`} target="_blank">
                                            <ExternalLink className="mr-1.5 h-4 w-4" /> View public page
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                </section>
            ) : (
                <p className="rounded-2xl border border-[#E6E8EC] bg-white p-6 text-sm text-gray-500">
                    This article could not be found. It may have been deleted.
                </p>
            )}

            {/* ---------- feedback ---------- */}
            <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                        <MessageSquare className="h-5 w-5 text-[#8C6A0A]" />
                        <h2 className="text-lg font-semibold">Feedback</h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <div role="tablist" aria-label="Filter feedback" className="flex gap-1 rounded-xl border border-[#E6E8EC] bg-white p-1">
                            {filters.map((f) => (
                                <button
                                    key={f.key}
                                    type="button"
                                    role="tab"
                                    aria-selected={filter === f.key}
                                    onClick={() => setFilter(f.key)}
                                    className={`flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm transition ${
                                        filter === f.key ? "bg-[#8C6A0A] font-semibold text-white" : "text-[#3A4652] hover:bg-gray-50"
                                    }`}
                                >
                                    {f.label}
                                    <span
                                        className={`rounded-full px-1.5 text-xs ${
                                            filter === f.key ? "bg-white/20" : "bg-gray-100"
                                        }`}
                                    >
                                        {f.count}
                                    </span>
                                </button>
                            ))}
                        </div>
                        <label className="relative">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                            <span className="sr-only">Search feedback</span>
                            <input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name or comment"
                                className="h-10 w-60 rounded-[10px] border border-[#D5D9DF] bg-white pl-9 pr-3 text-sm outline-none focus:border-[#8C6A0A]"
                            />
                        </label>
                    </div>
                </div>

                {isFeedbacksLoading ? (
                    <div className="flex justify-center p-10">
                        <Loader2 className="h-6 w-6 animate-spin text-[#8C6A0A]" />
                    </div>
                ) : shown.length === 0 ? (
                    <div className="rounded-2xl border-2 border-dashed border-[#E6E8EC] bg-white px-6 py-12 text-center text-sm text-gray-500">
                        {feedbacks.length === 0
                            ? "No one has left feedback on this article yet."
                            : "No feedback matches this filter."}
                    </div>
                ) : (
                    <ul className="flex flex-col gap-3">
                        {shown.map((f) => (
                            <li
                                key={f.news_feedback_id}
                                className="flex flex-col gap-3 rounded-2xl border border-[#E6E8EC] bg-white p-4 sm:flex-row sm:items-start sm:p-5"
                            >
                                <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full bg-[#FBF6E6] text-sm font-semibold text-[#8C6A0A]">
                                    {(f.fullname || "?").trim().charAt(0).toUpperCase()}
                                </span>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                        <span className="font-semibold">{f.fullname}</span>
                                        <span className="text-xs text-gray-500">{formatDateTime(f.created_at)}</span>
                                        {f.is_published ? (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">
                                                <CheckCircle2 className="h-3 w-3" /> Published
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                                                <Clock className="h-3 w-3" /> Pending
                                            </span>
                                        )}
                                    </div>
                                    <p className="mt-2 whitespace-pre-line break-words text-sm leading-relaxed text-gray-700">
                                        {f.thought}
                                    </p>
                                </div>
                                <div className="flex flex-none gap-2 sm:flex-col sm:items-stretch">
                                    <ComponentGuard anyPermissions={["NEWS:UPDATE"]}>
                                        <Button
                                            size="sm"
                                            variant={f.is_published ? "outline" : "default"}
                                            disabled={togglingId === f.news_feedback_id}
                                            onClick={() => handleToggle(f)}
                                            className={f.is_published ? "" : "bg-[#8C6A0A] hover:bg-[#6B5108]"}
                                        >
                                            {togglingId === f.news_feedback_id && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
                                            {f.is_published ? "Unpublish" : "Publish"}
                                        </Button>
                                    </ComponentGuard>
                                    <ComponentGuard anyPermissions={["NEWS:DELETE"]}>
                                        <Button
                                            size="sm"
                                            variant="outline"
                                            className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                                            onClick={() => setToDelete(f)}
                                        >
                                            <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
                                        </Button>
                                    </ComponentGuard>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <Dialog open={!!toDelete} onOpenChange={(o) => !o && !isDeleting && setToDelete(null)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete this feedback?</DialogTitle>
                        <DialogDescription>
                            The comment from {toDelete?.fullname} will be removed for good. This cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setToDelete(null)} disabled={isDeleting}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
                            {isDeleting && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                            Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
