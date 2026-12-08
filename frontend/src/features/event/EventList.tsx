"use client";

import { useState, useMemo } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { Eye, Plus, Download, Trash, MapPin, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

import { DataTable } from "@/features/template/component/DataTable";
import { TableLayout } from "@/features/template/component/TableLayout";
import type { FilterField, ActionButton } from "@/types/tableLayout";
import { ComponentGuard } from "@/components/auth/ComponentGuard";

import {
    useGetEventsQuery,
    useDeleteEventMutation,
} from "@/redux/api/eventApi";
import { Event } from "@/redux/types/event";
import { formatDate } from "@/utils/datetime";
import { extractExcerpt, getCoverAttachment } from "@/utils/newsMapper";
import { getImageUrl } from "@/utils/fileUrl";
import AdminEventCard from "@/components/pages/event-page-components/AdminEventCard";

/* ----------------------------------
   COMPONENT
----------------------------------- */
export default function EventList() {
    const router = useRouter();

    /* API */
    const { data = [], isLoading, isError } = useGetEventsQuery({ isAdmin: true });
    const [deleteEvent] = useDeleteEventMutation();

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
    const [statusFilter, setStatusFilter] = useState("");
    const [search, setSearch] = useState("");

    const filters: FilterField[] = [
        {
            key: "status",
            label: "Status",
            type: "multiselect",
            placeholder: "Select status",
            value: statusFilter,
            onChange: (v) => { setStatusFilter(v); setPageIndex(0); },
            options: [
                { label: "Draft", value: "draft" },
                { label: "Published", value: "published" },
                { label: "Scheduled", value: "scheduled" },
                { label: "Ongoing", value: "ongoing" },
                { label: "Completed", value: "completed" },
                { label: "Cancelled", value: "cancelled" },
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
        return data.filter((item: Event) => {
            const matchesStatus =
                !statusFilter || item.status === statusFilter;

            const matchesSearch =
                !search ||
                item.title?.toLowerCase().includes(search.toLowerCase());

            return matchesStatus && matchesSearch;
        });
    }, [data, statusFilter, search]);

    /* Pagination slice */
    const paginatedData = filteredData.slice(
        pageIndex * pageSize,
        pageIndex * pageSize + pageSize
    );

    /* ----------------------------------
       TABLE COLUMNS
    ----------------------------------- */
    const columns: ColumnDef<Event>[] = [
        {
            accessorKey: "title",
            header: "Title",
            cell: ({ row }) => (
                <div className="font-medium truncate max-w-[200px]">
                    {row.original.title}
                </div>
            ),
        },
        {
            accessorKey: "organizer",
            header: "Organizer",
        },
        {
            accessorKey: "start_time",
            header: "Date",
            cell: ({ row }) => {
                const date = row.original.start_time;
                return date ? formatDate(date) : "N/A";
            },
        },
        {
            accessorKey: "location",
            header: "Location",
            cell: ({ row }) => (
                <div className="flex items-center gap-1 text-muted-foreground">
                    <MapPin className="h-3 w-3" />
                    <span className="truncate max-w-[150px]">{row.original.location || "N/A"}</span>
                </div>
            ),
        },
        {
            accessorKey: "status",
            header: "Status",
            cell: ({ row }) => {
                const status = row.getValue("status") as string;
                let variant: "default" | "destructive" | "outline" | "secondary" = "outline";
                
                switch (status) {
                    case "published":
                    case "ongoing":
                        variant = "default";
                        break;
                    case "completed":
                    case "archived":
                        variant = "secondary";
                        break;
                    case "cancelled":
                    case "draft":
                        variant = "destructive";
                        break;
                    case "scheduled":
                        variant = "outline";
                        break;
                }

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
                const eventId = row.original.event_id;

                return (
                    <div className="flex items-center gap-1">
                        <ComponentGuard anyPermissions={["EVENTS:UPDATE"]}>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => router.push(`/admin/events/${eventId}`)}
                            >
                                <Eye className="h-4 w-4" />
                            </Button>
                        </ComponentGuard>

                        <ComponentGuard anyPermissions={["EVENTS:DELETE"]}>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => {
                                    if (confirm("Are you sure you want to delete this event?")) {
                                        deleteEvent(eventId);
                                    }
                                }}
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
            label: "Add Event",
            icon: <Plus className="h-4 w-4" />,
            variant: "default",
            onClick: () => router.push("/admin/events/create"),
            permissions: ["EVENTS:CREATE"],
        },
    ];

    /* ----------------------------------
       RENDER
    ----------------------------------- */
    return (
        <TableLayout
            title="Manage Events"
            description="View and manage all upcoming and past events"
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
                        const cover = getCoverAttachment(item.attachments)?.attachment;
                        const isVideo = /\.(mp4|webm|ogg|mov)$/i.test(cover?.file_path ?? "");
                        return (
                            <AdminEventCard
                                key={item.event_id}
                                id={item.event_id}
                                title={item.title}
                                excerpt={item.description || extractExcerpt(item.content)}
                                media={cover ? { url: getImageUrl(cover, "large"), type: isVideo ? "video" : "image" } : null}
                                status={item.status}
                                displayStatus={item.computed_status || item.status}
                                startTime={item.start_time}
                                endTime={item.end_time}
                                location={item.location}
                                organizer={item.organizer}
                                category={item.category?.name}
                            />
                        );
                    })}
                    {!isLoading && paginatedData.length === 0 && (
                        <p className="col-span-full rounded-xl border-2 border-dashed py-12 text-center text-sm text-gray-500">
                            {search || statusFilter ? "No events match your filters." : "No events yet."}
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
                        <Button variant="outline" size="sm" disabled={pageIndex === 0} onClick={() => setPageIndex((i) => i - 1)}>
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
