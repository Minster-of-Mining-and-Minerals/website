"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import Link from "next/link";
import { Calendar, Clock, EyeOff, ImageIcon, Loader2, MapPin, Send, Trash2, User } from "lucide-react";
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
import { ComponentGuard } from "@/components/auth/ComponentGuard";
import { useDeleteEventMutation, useUpdateEventMutation } from "@/redux/api/eventApi";
import { formatDate, formatTimeShort } from "@/utils/datetime";

export type AdminEventCardProps = {
    id: string;
    title: string;
    excerpt: string;
    media: { url: string; type: "image" | "video" } | null;
    /** Stored status (what the admin set). */
    status: string;
    /** Status worked out from the dates (e.g. ongoing, completed), if any. */
    displayStatus: string;
    startTime?: string;
    endTime?: string;
    location?: string;
    organizer?: string;
    category?: string;
};

/* Colours per status: draft amber, live green, finished grey, cancelled red. */
const STATUS_STYLE: Record<string, string> = {
    draft: "bg-amber-100 text-amber-800",
    scheduled: "bg-sky-100 text-sky-800",
    published: "bg-emerald-100 text-emerald-800",
    ongoing: "bg-emerald-600 text-white",
    completed: "bg-gray-200 text-gray-700",
    archived: "bg-gray-200 text-gray-700",
    cancelled: "bg-red-100 text-red-700",
};

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default function AdminEventCard({
    id,
    title,
    excerpt,
    media,
    status,
    displayStatus,
    startTime,
    endTime,
    location,
    organizer,
    category,
}: AdminEventCardProps) {
    const sameDay = startTime && endTime && formatDate(startTime) === formatDate(endTime);

    return (
        <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="group flex flex-col overflow-hidden rounded-2xl bg-white shadow-md"
        >
            {/* Cover, 16:9 like the public cards */}
            <Link href={`/admin/events/${id}`} className="relative block aspect-video w-full overflow-hidden bg-gray-100">
                <motion.div whileHover={{ scale: 1.05 }} className="relative h-full w-full">
                    {media?.type === "image" && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={media.url} alt={title} className="h-full w-full object-cover" />
                    )}
                    {media?.type === "video" && (
                        <video src={media.url} className="h-full w-full object-cover" muted loop playsInline />
                    )}
                    {!media && (
                        <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-sm text-gray-400">
                            <ImageIcon className="h-8 w-8" aria-hidden />
                            No cover image
                        </div>
                    )}
                </motion.div>

                <div className="absolute left-3 top-3 flex flex-col items-start gap-2">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS_STYLE[displayStatus] ?? "bg-gray-200 text-gray-700"}`}>
                        {label(displayStatus)}
                    </span>
                    {startTime && (
                        <span className="flex items-center gap-1 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-gray-800">
                            <Calendar className="h-3 w-3" />
                            {formatDate(startTime)}
                        </span>
                    )}
                </div>
            </Link>

            {/* Content */}
            <div className="flex flex-1 flex-col p-5">
                {category && <p className="mb-1 text-xs font-semibold text-[#8C6A0A]">{category}</p>}

                <h3 className="mb-2 line-clamp-2 text-base font-bold text-gray-900">{title}</h3>

                {excerpt && <p className="mb-3 line-clamp-3 text-sm text-gray-600">{excerpt}</p>}

                <ul className="mb-3 space-y-1.5 text-sm text-gray-600">
                    {startTime && (
                        <li className="flex items-center gap-2">
                            <Clock className="h-4 w-4 flex-none text-[#8C6A0A]" />
                            <span>
                                {formatTimeShort(startTime)}
                                {endTime &&
                                    (sameDay
                                        ? ` – ${formatTimeShort(endTime)}`
                                        : ` – ${formatDate(endTime)} ${formatTimeShort(endTime)}`)}
                            </span>
                        </li>
                    )}
                    <li className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 flex-none text-[#8C6A0A]" />
                        <span className="truncate">{location || "Online / to be decided"}</span>
                    </li>
                    {organizer && (
                        <li className="flex items-center gap-2">
                            <User className="h-4 w-4 flex-none text-[#8C6A0A]" />
                            <span className="truncate">{organizer}</span>
                        </li>
                    )}
                </ul>

                <div className="mt-auto flex items-center justify-between gap-2 border-t pt-4">
                    <ComponentGuard anyPermissions={["EVENTS:UPDATE"]}>
                        <Link
                            href={`/admin/events/${id}`}
                            className="flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline"
                        >
                            Edit Event <span aria-hidden>→</span>
                        </Link>
                    </ComponentGuard>
                    <EventActions id={id} title={title} status={status} />
                </div>
            </div>
        </motion.div>
    );
}

function EventActions({ id, title, status }: { id: string; title: string; status: string }) {
    const [updateEvent, { isLoading: updating }] = useUpdateEventMutation();
    const [deleteEvent, { isLoading: deleting }] = useDeleteEventMutation();
    const [confirmDelete, setConfirmDelete] = useState(false);

    const setStatus = async (next: "published" | "draft") => {
        try {
            await updateEvent({ id, data: { status: next } }).unwrap();
            toast.success(next === "published" ? "Event published" : "Event moved to drafts");
        } catch {
            toast.error("Could not change the status. Please try again.");
        }
    };

    const remove = async () => {
        try {
            await deleteEvent(id).unwrap();
            toast.success("Event deleted");
            setConfirmDelete(false);
        } catch {
            toast.error("Could not delete the event. Please try again.");
        }
    };

    return (
        <div className="flex gap-2">
            <ComponentGuard anyPermissions={["EVENTS:UPDATE"]}>
                {status === "draft" ? (
                    <Button size="sm" className="h-8 gap-1" disabled={updating} onClick={() => setStatus("published")}>
                        {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />} Publish
                    </Button>
                ) : status === "published" ? (
                    <Button size="sm" variant="outline" className="h-8 gap-1" disabled={updating} onClick={() => setStatus("draft")}>
                        {updating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <EyeOff className="h-3.5 w-3.5" />} Unpublish
                    </Button>
                ) : null}
            </ComponentGuard>

            <ComponentGuard anyPermissions={["EVENTS:DELETE"]}>
                <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-red-600 hover:bg-red-50 hover:text-red-700"
                    aria-label={`Delete ${title}`}
                    title="Delete"
                    onClick={() => setConfirmDelete(true)}
                >
                    <Trash2 className="h-4 w-4" />
                </Button>
            </ComponentGuard>

            <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Delete this event?</DialogTitle>
                        <DialogDescription>“{title}” will be removed from the website.</DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={remove} disabled={deleting}>
                            {deleting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                            Delete
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
