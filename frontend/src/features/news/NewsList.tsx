"use client";

import { useState, useMemo } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Eye, Plus, Download, Trash, MessageSquare, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

import { DataTable } from "@/features/template/component/DataTable";
import { TableLayout } from "@/features/template/component/TableLayout";
import type { FilterField, ActionButton } from "@/types/tableLayout";
import { ComponentGuard } from "@/components/auth/ComponentGuard";

import AdminNewsCard from "@/components/pages/news-page-components/AdminNewsCard";

import {
    useGetNewsQuery,
    useDeleteNewsMutation,
    useGetAllNewsFeedbacksQuery,
} from "@/redux/api/newsApi";
import { News } from "@/redux/types/news";
import {
    extractExcerpt,
    extractHeadlineImage,
    extractTags,
    calculateReadingTime,
} from "@/utils/newsMapper";

/* ----------------------------------
   COMPONENT
----------------------------------- */
export default function NewsList() {
    const router = useRouter();

    /* API */
    const { data = [], isLoading, isError } = useGetNewsQuery({ isAdmin: true });
    const [deleteNews] = useDeleteNewsMutation();
    const { data: allFeedbacks = [] } = useGetAllNewsFeedbacksQuery();

    /* Feedback counts per article, for the Feedback button */
    const feedbackStats = useMemo(() => {
        const stats = new Map<string, { total: number; pending: number }>();
        for (const f of allFeedbacks) {
            const cur = stats.get(f.news_id) ?? { total: 0, pending: 0 };
            cur.total += 1;
            if (!f.is_published) cur.pending += 1;
            stats.set(f.news_id, cur);
        }
        return stats;
    }, [allFeedbacks]);

    /* View mode */
    const [viewMode, setViewMode] = useState<"table" | "card">("card");

    /* Pagination */
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(12);

    const handlePagination = (index: number, size: number) => {
        setPageIndex(index);
        setPageSize(size);
    };

    /* Filters */
    const [categoryFilter, setCategoryFilter] = useState("");
    const [search, setSearch] = useState("");

    const filters: FilterField[] = [
        {
            key: "category",
            label: "Category",
            type: "multiselect",
            placeholder: "Select category",
            value: categoryFilter,
            onChange: (v) => { setCategoryFilter(v); setPageIndex(0); },
            options: [
                { label: "Projects", value: "Projects" },
                { label: "Training", value: "Training" },
                { label: "Policy", value: "Policy" },
            ],
        },
        {
            key: "search",
            label: "Search",
            type: "text",
            placeholder: "Search title",
            value: search,
            onChange: (v) => { setSearch(v); setPageIndex(0); },
        },
    ];

    /* ----------------------------------
       DATA FILTERING
    ----------------------------------- */
    const filteredData = useMemo(() => {
        return data.filter((item: News) => {
            const tags = extractTags(item.tag_links || []);
            const itemCategory = tags[0] || "General";

            const matchesCategory =
                !categoryFilter || itemCategory === categoryFilter;

            const matchesSearch =
                !search ||
                item.title?.toLowerCase().includes(search.toLowerCase());

            return matchesCategory && matchesSearch;
        });
    }, [data, categoryFilter, search]);

    /* Pagination slice */
    const paginatedData = filteredData.slice(
        pageIndex * pageSize,
        pageIndex * pageSize + pageSize
    );

    /* ----------------------------------
       TABLE COLUMNS
    ----------------------------------- */
    const columns: ColumnDef<News>[] = [
        {
            accessorKey: "title",
            header: "Title",
        },
        {
            accessorKey: "category",
            header: "Category",
        },
        {
            accessorKey: "author",
            header: "Author",
        },
        {
            accessorKey: "views",
            header: "Views",
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => {
                const status = row.getValue("status") as string;
                let variant: "default" | "destructive" | "outline" | "secondary" = "outline";
                if (status === "published") variant = "default";
                if (status === "archived") variant = "secondary";
                if (status === "draft") variant = "destructive";

                return (
                    <Badge variant={variant}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                    </Badge>
                );
            },
        },
        {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => {
                const newsId = row.original.news_id;

                return (
                    <div className="flex items-center gap-1">
                        <ComponentGuard anyPermissions={["NEWS:UPDATE"]}>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => router.push(`/admin/news/${newsId}`)}
                            >
                                <Eye className="h-4 w-4" />
                            </Button>
                        </ComponentGuard>

                        <Button
                            variant="ghost"
                            size="icon"
                            title="Feedback"
                            onClick={() => router.push(`/admin/news/feedbacks/${newsId}`)}
                        >
                            <MessageSquare className="h-4 w-4" />
                        </Button>

                        <ComponentGuard anyPermissions={["NEWS:DELETE"]}>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteNews(newsId)}
                            >
                                <Trash className="h-4 w-4 text-destructive" />
                            </Button>
                        </ComponentGuard>
                    </div>
                );
            },
        },
    ];

    /* ----------------------------------
       TOP ACTIONS
    ----------------------------------- */
    const actions: ActionButton[] = [
        {
            label: "Export",
            icon: <Download className="h-4 w-4" />,
            variant: "outline",
            onClick: () => console.log("Export clicked"),
        },
        {
            label: "Add News",
            icon: <Plus className="h-4 w-4" />,
            variant: "default",
            onClick: () => router.push("/admin/news/create"),
            permissions: ["NEWS:CREATE"],
        },
    ];

    /* ----------------------------------
       RENDER
    ----------------------------------- */
    return (
        <TableLayout
            title="Manage News"
            description="View and manage all news articles"
            actions={actions}
            filters={filters}
            filterColumnsPerRow={1}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
        >
            {viewMode === "table" ? (
                <DataTable
                    columns={columns}
                    data={paginatedData}
                    totalPageCount={Math.ceil(filteredData.length / pageSize)}
                    handlePagination={handlePagination}
                    tablePageSize={pageSize}
                    currentIndex={pageIndex}
                />
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {paginatedData.map((item) => {
                        const excerpt = extractExcerpt(item.content);
                        const tags = extractTags(item.tag_links || []);
                        const headlineImage = extractHeadlineImage(item.attachments || []);

                        return (
                            <AdminNewsCard
                                key={item.news_id}
                                id={item.news_id}
                                title={item.title}
                                excerpt={excerpt}
                                media={headlineImage as any}
                                status={item.status}
                                publishedAt={item.published_at}
                                category={tags[0] || "General"}
                                tags={tags}
                                readingTime={() => calculateReadingTime(excerpt)}
                                feedbackCount={feedbackStats.get(item.news_id)?.total ?? 0}
                                pendingFeedbackCount={feedbackStats.get(item.news_id)?.pending ?? 0}
                            />
                        );
                    })}
                    {!isLoading && paginatedData.length === 0 && (
                        <p className="col-span-full rounded-xl border-2 border-dashed py-12 text-center text-sm text-gray-500">
                            {search || categoryFilter ? "No news matches your filters." : "No news yet."}
                        </p>
                    )}
                </div>
            )}

            {viewMode === "card" && filteredData.length > pageSize && (
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600">
                    <span>
                        Showing {pageIndex * pageSize + 1}–{Math.min((pageIndex + 1) * pageSize, filteredData.length)} of{" "}
                        {filteredData.length}
                    </span>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={pageIndex === 0}
                            onClick={() => setPageIndex((i) => i - 1)}
                        >
                            <ChevronLeft className="h-4 w-4" /> Previous
                        </Button>
                        <span>
                            Page {pageIndex + 1} of {Math.ceil(filteredData.length / pageSize)}
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={(pageIndex + 1) * pageSize >= filteredData.length}
                            onClick={() => setPageIndex((i) => i + 1)}
                        >
                            Next <ChevronRight className="h-4 w-4" />
                        </Button>
                    </div>
                </div>
            )}
        </TableLayout>
    );
}