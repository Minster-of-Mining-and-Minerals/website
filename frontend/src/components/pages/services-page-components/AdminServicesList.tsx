"use client";

import { useState } from "react";
import { ColumnDef } from "@tanstack/react-table";
import { ChevronLeft, ChevronRight, Edit, Loader2, Pencil, Plus, Trash, Trash2 } from "lucide-react";
import * as LucideIcons from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

import type { FilterField, ActionButton } from "@/types/tableLayout";
import { useGetServicesQuery, useDeleteServiceMutation } from "@/redux/api/serviceApi";
import { Service } from "@/redux/types/service";

import { TableLayout } from "@/features/template/component/TableLayout";
import { DataTable } from "@/features/template/component/DataTable";
import ServiceModal from "./ServiceModal";
import { ComponentGuard } from "@/components/auth/ComponentGuard";
import ServiceCard from "./ServiceCard";

/** Looks up a lucide icon by name, falling back to a file icon. */
const iconFor = (name: string) =>
    (LucideIcons as unknown as Record<string, LucideIcons.LucideIcon>)[name] ?? LucideIcons.File;

/* ----------------------------------
   COMPONENT
----------------------------------- */
export default function AdminServicesList() {
    /* API */
    const { data = [], isLoading } = useGetServicesQuery();
    const [deleteService, { isLoading: deleting }] = useDeleteServiceMutation();

    /* View mode: cards look like the public Services page */
    const [viewMode, setViewMode] = useState<"table" | "card">("card");

    /* Modal */
    const [isModalOpen, setModalOpen] = useState(false);
    const [currentService, setCurrentService] = useState<Service | null>(null);
    const [toDelete, setToDelete] = useState<Service | null>(null);
    /* Public preview: a panel beside the list on wide screens, a pop-up on phones */
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [previewing, setPreviewing] = useState<Service | null>(null);
    const showPreview = (service: Service) => {
        setSelectedId(service.service_id);
        // The side panel shows from 1024px; narrower screens get a pop-up.
        if (!window.matchMedia("(min-width: 1024px)").matches) setPreviewing(service);
    };

    const openEdit = (service: Service | null) => {
        setCurrentService(service);
        setModalOpen(true);
    };

    const confirmDelete = async () => {
        if (!toDelete) return;
        try {
            await deleteService(toDelete.service_id).unwrap();
            toast.success("Service deleted");
            setToDelete(null);
        } catch {
            toast.error("Could not delete the service. Please try again.");
        }
    };

    /* Pagination */
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(12);

    const handlePagination = (index: number, size: number) => {
        setPageIndex(index);
        setPageSize(size);
    };

    /* Filters */
    const [search, setSearch] = useState("");

    const filters: FilterField[] = [
        {
            key: "search",
            label: "Search",
            type: "text",
            placeholder: "Search service title",
            value: search,
            onChange: (v) => {
                setSearch(v);
                setPageIndex(0);
            },
        },
    ];

    /* ----------------------------------
       TABLE COLUMNS
    ----------------------------------- */
    const columns: ColumnDef<Service>[] = [
        {
            accessorKey: "title",
            header: "Title",
            cell: ({ row }) => <span className="font-medium">{row.getValue("title")}</span>,
        },
        {
            accessorKey: "content",
            header: "Description",
            cell: ({ row }) => (
                <div className="max-w-[300px] truncate" title={row.getValue("content")}>
                    {row.getValue("content")}
                </div>
            ),
        },
        {
            accessorKey: "icon",
            header: "Icon",
            cell: ({ row }) => {
                const iconName = row.getValue("icon") as string;
                const Icon = iconFor(iconName);
                return (
                    <div className="flex items-center gap-2">
                        <Icon className="w-5 h-5 text-golden-dark" />
                        <span className="capitalize">{iconName}</span>
                    </div>
                );
            },
        },
        {
            id: "actions",
            header: "Actions",
            cell: ({ row }) => {
                const service = row.original;
                return (
                    <div className="flex items-center gap-1">
                        <ComponentGuard anyPermissions={["SERVICES:UPDATE"]}>
                            <Button variant="ghost" size="icon" title="Edit" onClick={() => openEdit(service)}>
                                <Edit className="h-4 w-4" />
                            </Button>
                        </ComponentGuard>
                        <ComponentGuard anyPermissions={["SERVICES:DELETE"]}>
                            <Button variant="ghost" size="icon" title="Delete" onClick={() => setToDelete(service)}>
                                <Trash className="h-4 w-4 text-destructive" />
                            </Button>
                        </ComponentGuard>
                    </div>
                );
            },
        },
    ];

    /* Top actions */
    const actions: ActionButton[] = [
        {
            label: "Add Service",
            icon: <Plus className="h-4 w-4" />,
            onClick: () => openEdit(null),
            permissions: ["SERVICES:CREATE"],
        },
    ];

    /* Client-side filtering */
    const filteredData = data.filter((service) =>
        search ? service.title.toLowerCase().includes(search.toLowerCase()) : true
    );

    /* The previewed service: the one clicked, else the first shown */
    const selected = filteredData.find((x) => x.service_id === selectedId) ?? filteredData[0] ?? null;

    /* Pagination slice */
    const paginatedData = filteredData.slice(pageIndex * pageSize, pageIndex * pageSize + pageSize);

    return (
        <>
            <TableLayout
                title="Services Management"
                description="Manage the services shown on the public Services page"
                actions={actions}
                filters={filters}
                filterColumnsPerRow={1}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
            >
                <div className={viewMode === "card" ? "lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6" : ""}>
                <div className="min-w-0">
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
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                        {paginatedData.map((service) => {
                            const Icon = iconFor(service.icon);
                            const isSelected = selected?.service_id === service.service_id;
                            return (
                                <div
                                    key={service.service_id}
                                    role="button"
                                    tabIndex={0}
                                    aria-pressed={isSelected}
                                    aria-label={`Show public preview of ${service.title}`}
                                    onClick={() => showPreview(service)}
                                    onKeyDown={(e) => {
                                        if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
                                            e.preventDefault();
                                            showPreview(service);
                                        }
                                    }}
                                    className={`flex cursor-pointer flex-col rounded-xl border bg-white p-4 shadow-sm transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C6A0A] ${
                                        isSelected ? "border-[#E2CF8C] ring-1 ring-[#E2CF8C]" : "border-gray-100"
                                    }`}
                                >
                                    <div className="flex items-start gap-3">
                                        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-lg bg-golden-dark/10">
                                            <Icon className="h-5 w-5 text-golden-dark" />
                                        </span>
                                        <h3 className="min-w-0 flex-1 self-center text-base font-bold leading-snug text-gray-900">
                                            {service.title}
                                        </h3>
                                    </div>
                                    <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-gray-600" title={service.content}>
                                        {service.content}
                                    </p>
                                </div>
                            );
                        })}
                        {!isLoading && paginatedData.length === 0 && (
                            <p className="col-span-full rounded-xl border-2 border-dashed py-12 text-center text-sm text-gray-500">
                                {search ? "No services match your search." : "No services yet."}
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
                </div>

                {/* Public preview panel: card view, wide screens only */}
                {viewMode === "card" && (
                <aside className="hidden lg:sticky lg:top-6 lg:block">
                    <div className="rounded-xl bg-gray-50 p-4">
                        <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Public preview</p>
                        <p className="mb-3 mt-0.5 text-xs text-gray-500">Click a service to see it as visitors do.</p>
                        {selected ? (
                            <>
                                <ServiceCard
                                    title={selected.title}
                                    description={selected.content}
                                    icon={iconFor(selected.icon)}
                                />
                                <PreviewActions service={selected} onEdit={openEdit} onDelete={setToDelete} />
                            </>
                        ) : (
                            <p className="rounded-xl border-2 border-dashed py-10 text-center text-sm text-gray-500">No service selected.</p>
                        )}
                    </div>
                </aside>
                )}
                </div>
            </TableLayout>

            <ServiceModal
                open={isModalOpen}
                onOpenChange={setModalOpen}
                currentService={currentService}
                setCurrentService={setCurrentService}
            />

            {/* Public preview on phones, where there is no side panel */}
            <Dialog open={!!previewing} onOpenChange={(o) => !o && setPreviewing(null)}>
                <DialogContent className="sm:max-w-[480px] bg-gray-50">
                    <DialogHeader>
                        <DialogTitle>Public preview</DialogTitle>
                        <DialogDescription>This is how the card looks on the public Services page.</DialogDescription>
                    </DialogHeader>
                    {previewing && (
                        <ServiceCard
                            title={previewing.title}
                            description={previewing.content}
                            icon={iconFor(previewing.icon)}
                        />
                    )}
                    {previewing && (
                        <PreviewActions
                            service={previewing}
                            onEdit={(sv) => {
                                setPreviewing(null);
                                openEdit(sv);
                            }}
                            onDelete={(sv) => {
                                setPreviewing(null);
                                setToDelete(sv);
                            }}
                        />
                    )}
                </DialogContent>
            </Dialog>

            <Dialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete this service?</DialogTitle>
                        <DialogDescription>“{toDelete?.title}” will be removed from the public Services page.</DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setToDelete(null)}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={confirmDelete} disabled={deleting}>
                            {deleting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                            Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

/** Edit and Delete, shown under the previewed card. */
function PreviewActions({
    service,
    onEdit,
    onDelete,
}: {
    service: Service;
    onEdit: (service: Service) => void;
    onDelete: (service: Service) => void;
}) {
    return (
        <div className="mt-3 flex gap-2">
            <ComponentGuard anyPermissions={["SERVICES:UPDATE"]}>
                <Button size="sm" className="flex-1" onClick={() => onEdit(service)}>
                    <Pencil className="mr-1 h-4 w-4" /> Edit
                </Button>
            </ComponentGuard>
            <ComponentGuard anyPermissions={["SERVICES:DELETE"]}>
                <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                    onClick={() => onDelete(service)}
                >
                    <Trash2 className="mr-1 h-4 w-4" /> Delete
                </Button>
            </ComponentGuard>
        </div>
    );
}
