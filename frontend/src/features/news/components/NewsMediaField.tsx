"use client";

import React, { useState } from "react";
import AspectCropper from "@/components/common/AspectCropper";
import type { PixelArea } from "@/utils/cropImage";
import { Crop, Film, Loader2, Star, Trash2, Upload } from "lucide-react";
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
import {
    useDeleteAttachmentMutation,
    useUploadAttachmentsMutation,
} from "@/redux/api/attachementApi";
import { getFileUrl, getImageUrl, type AttachmentLike } from "@/utils/fileUrl";
import { cropImageToFile, toLocalObjectUrl } from "@/utils/cropImage";

/** News images are shown 16:9 everywhere on the public site. */
export const NEWS_ASPECT = 16 / 9;

export type NewsMediaType = "image" | "video" | "pdf" | "document";

export type NewsMediaItem = {
    attachment_id: string;
    file_name: string;
    file_path?: string;
    /** What the admin sees: the large variant or a local blob. */
    previewUrl: string;
    /** The uncropped original, so a re-crop starts from the full picture. */
    sourceUrl?: string;
    file_type: NewsMediaType;
    is_cover?: boolean;
    /** Uploaded in this session (safe to delete from the server on remove). */
    isNew?: boolean;
};

export const getMediaType = (fileName = "", mime?: string | null): NewsMediaType => {
    if (mime?.startsWith("image/")) return "image";
    if (mime?.startsWith("video/")) return "video";
    const ext = fileName.split(".").pop()?.toLowerCase() || "";
    if (["jpg", "jpeg", "png", "gif", "webp", "svg", "bmp", "avif"].includes(ext)) return "image";
    if (["mp4", "mov", "avi", "mkv", "webm", "flv", "wmv", "m4v", "3gp", "ogg"].includes(ext)) return "video";
    if (ext === "pdf") return "pdf";
    return "document";
};

/** Builds an item from an existing attachment row (Edit News). */
export const toNewsMediaItem = (
    attachment: AttachmentLike & { attachment_id: string; file_name: string },
    is_cover = false
): NewsMediaItem => ({
    attachment_id: attachment.attachment_id,
    file_name: attachment.file_name,
    file_path: attachment.file_path ?? undefined,
    previewUrl: getImageUrl(attachment, "large"),
    sourceUrl: attachment.file_path ? getFileUrl(attachment.file_path) : undefined,
    file_type: getMediaType(attachment.file_name, attachment.mime_type),
    is_cover,
});

/** The cover: the image marked as cover, else the first image. */
export const getCoverId = (items: NewsMediaItem[]): string | undefined =>
    (items.find((i) => i.is_cover && i.file_type === "image") ??
        items.find((i) => i.file_type === "image"))?.attachment_id;

type CropJob = {
    /** Local URL of the uncropped image. */
    src: string;
    fileName: string;
    /** Set when re-cropping an item that is already in the list. */
    replaceId?: string;
};

interface NewsMediaFieldProps {
    items: NewsMediaItem[];
    onChange: (items: NewsMediaItem[]) => void;
    label?: string;
    /** id of the file input; must be unique on the page. */
    inputId?: string;
    /** Where the cover appears, for the hint under the images. */
    coverNote?: string;
}

export function NewsMediaField({
    items,
    onChange,
    label = "Media (Images & Videos)",
    inputId = "news-media",
    coverNote = "news cards and the home page",
}: NewsMediaFieldProps) {
    const [uploadAttachments] = useUploadAttachmentsMutation();
    const [deleteAttachment] = useDeleteAttachmentMutation();

    const [queue, setQueue] = useState<CropJob[]>([]);
    const [area, setArea] = useState<PixelArea | null>(null);
    const [busy, setBusy] = useState(false);
    const [loadingId, setLoadingId] = useState<string | null>(null);

    const job = queue[0];
    const coverId = getCoverId(items);

    const uploadOne = async (file: File) => {
        const result = await uploadAttachments({ files: [file] }).unwrap();
        const uploaded = result.attachments?.[0];
        if (!uploaded) throw new Error("No attachment returned");
        return uploaded;
    };

    const nextJob = () => {
        setQueue((q) => q.slice(1));
        setArea(null);
    };

    /* ---------- pick files ---------- */
    const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        e.target.value = "";
        if (!files.length) return;

        const images = files.filter((f) => getMediaType(f.name, f.type) === "image");
        const others = files.filter((f) => getMediaType(f.name, f.type) !== "image");

        // Images go through the 16:9 crop step first.
        if (images.length) {
            setQueue((q) => [
                ...q,
                ...images.map((f) => ({ src: URL.createObjectURL(f), fileName: f.name })),
            ]);
        }

        // Videos are uploaded as they are (shown letterboxed in a 16:9 frame).
        let next = items;
        for (const file of others) {
            try {
                const up = await uploadOne(file);
                next = [
                    ...next,
                    {
                        attachment_id: up.attachment_id,
                        file_name: up.file_name,
                        file_path: up.file_path,
                        previewUrl: URL.createObjectURL(file),
                        file_type: getMediaType(up.file_name, file.type),
                        isNew: true,
                    },
                ];
                toast.success(`${file.name} uploaded`);
            } catch {
                toast.error(`Failed to upload ${file.name}`);
            }
        }
        if (next !== items) onChange(next);
    };

    /* ---------- crop dialog ---------- */
    const confirmCrop = async () => {
        if (!job || !area) return;
        setBusy(true);
        try {
            const file = await cropImageToFile(job.src, area, job.fileName);
            const up = await uploadOne(file);
            const item: NewsMediaItem = {
                attachment_id: up.attachment_id,
                file_name: up.file_name,
                file_path: up.file_path,
                previewUrl: URL.createObjectURL(file),
                sourceUrl: job.src,
                file_type: "image",
                isNew: true,
            };

            if (job.replaceId) {
                const old = items.find((i) => i.attachment_id === job.replaceId);
                onChange(
                    items.map((i) =>
                        i.attachment_id === job.replaceId ? { ...item, is_cover: old?.is_cover } : i
                    )
                );
                // A file uploaded in this session and now replaced is unused: remove it.
                // Older files are kept; they may be used elsewhere.
                if (old?.isNew) deleteAttachment(old.attachment_id).unwrap().catch(() => {});
                toast.success("Image re-cropped");
            } else {
                onChange([...items, item]);
                toast.success(`${job.fileName} uploaded`);
            }
            nextJob();
        } catch (err) {
            console.error(err);
            toast.error(`Failed to crop or upload ${job.fileName}`);
        } finally {
            setBusy(false);
        }
    };

    const cancelCrop = () => {
        if (job && !job.replaceId && job.src.startsWith("blob:")) URL.revokeObjectURL(job.src);
        nextJob();
    };

    /* ---------- item actions ---------- */
    const startRecrop = async (item: NewsMediaItem) => {
        const source = item.sourceUrl || item.previewUrl;
        if (!source) return;
        setLoadingId(item.attachment_id);
        try {
            const src = await toLocalObjectUrl(source);
            setQueue((q) => [...q, { src, fileName: item.file_name, replaceId: item.attachment_id }]);
        } catch {
            toast.error("Could not load this image for cropping");
        } finally {
            setLoadingId(null);
        }
    };

    const setCover = (id: string) =>
        onChange(items.map((i) => ({ ...i, is_cover: i.attachment_id === id })));

    const remove = async (item: NewsMediaItem) => {
        // Only files uploaded in this session are deleted from the server;
        // existing ones are just unlinked from the article when it is saved.
        if (item.isNew) {
            try {
                await deleteAttachment(item.attachment_id).unwrap();
            } catch {
                toast.error("Failed to delete file");
                return;
            }
        }
        onChange(items.filter((i) => i.attachment_id !== item.attachment_id));
    };

    return (
        <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
                <label htmlFor={inputId} className="block text-sm font-medium">
                    {label}
                </label>
                <span className="text-xs text-gray-500">Images are cropped to 16:9</span>
            </div>

            <div className="relative flex flex-col items-center justify-center rounded-md border border-dashed border-[#B1C9E3] p-3 hover:bg-gray-50">
                <input
                    id={inputId}
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={handleFiles}
                    className="absolute inset-0 cursor-pointer opacity-0"
                />
                <Upload className="h-6 w-6 text-gray-500" />
                <p className="mt-1 text-sm text-gray-600">Click or drag to upload</p>
            </div>

            {items.length > 0 && (
                <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                        {items.map((item) => {
                            const isCover = item.attachment_id === coverId;
                            const isImage = item.file_type === "image";
                            return (
                                <div
                                    key={item.attachment_id}
                                    className={`group overflow-hidden rounded-md border bg-gray-50 ${isCover ? "border-amber-500 ring-2 ring-amber-400" : "border-gray-200"}`}
                                >
                                    <div className="relative aspect-video bg-black">
                                        {isImage ? (
                                            // eslint-disable-next-line @next/next/no-img-element
                                            <img
                                                src={item.previewUrl}
                                                alt={item.file_name}
                                                className="h-full w-full object-cover"
                                            />
                                        ) : item.file_type === "video" ? (
                                            <video src={item.previewUrl} muted className="h-full w-full object-contain" />
                                        ) : (
                                            <div className="flex h-full items-center justify-center text-xs text-white">
                                                {item.file_name}
                                            </div>
                                        )}
                                        {isCover && (
                                            <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-amber-500 px-1.5 py-0.5 text-[11px] font-semibold text-white shadow">
                                                <Star className="h-3 w-3 fill-current" /> Cover
                                            </span>
                                        )}
                                        {item.file_type === "video" && (
                                            <Film className="absolute right-1.5 top-1.5 h-4 w-4 text-white drop-shadow" />
                                        )}
                                    </div>
                                    <div className="flex items-center justify-between gap-1 px-1.5 py-1">
                                        <span className="min-w-0 truncate text-xs text-gray-600" title={item.file_name}>
                                            {item.file_name}
                                        </span>
                                        <div className="flex shrink-0">
                                            {isImage && (
                                                <>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-7 w-7"
                                                        title={isCover ? "Cover image" : "Set as cover"}
                                                        aria-label="Set as cover"
                                                        onClick={() => setCover(item.attachment_id)}
                                                    >
                                                        <Star className={`h-4 w-4 ${isCover ? "fill-amber-500 text-amber-500" : "text-gray-500"}`} />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-7 w-7"
                                                        title="Re-crop"
                                                        aria-label="Re-crop"
                                                        disabled={loadingId === item.attachment_id}
                                                        onClick={() => startRecrop(item)}
                                                    >
                                                        {loadingId === item.attachment_id ? (
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <Crop className="h-4 w-4 text-[#094C81]" />
                                                        )}
                                                    </Button>
                                                </>
                                            )}
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                className="h-7 w-7"
                                                title="Remove"
                                                aria-label="Remove"
                                                onClick={() => remove(item)}
                                            >
                                                <Trash2 className="h-4 w-4 text-red-600" />
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    <p className="text-xs text-gray-500">
                        The <Star className="inline h-3 w-3 fill-amber-500 text-amber-500" /> cover is shown on {coverNote}.
                        Without a choice, the first image is used.
                    </p>
                </>
            )}

            {/* 16:9 crop dialog: one image at a time */}
            <Dialog open={!!job} onOpenChange={(open) => !open && !busy && cancelCrop()}>
                <DialogContent className="sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>{job?.replaceId ? "Re-crop image" : "Crop image to 16:9"}</DialogTitle>
                        <DialogDescription>
                            Drag the box to move it, and drag its edges or corners to resize it. It stays 16:9.
                            {queue.length > 1 && ` ${queue.length - 1} more image${queue.length > 2 ? "s" : ""} after this one.`}
                        </DialogDescription>
                    </DialogHeader>
                    {job && <AspectCropper key={job.src} src={job.src} aspect={NEWS_ASPECT} onChange={setArea} />}
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={cancelCrop} disabled={busy}>
                            {job?.replaceId ? "Cancel" : "Skip this image"}
                        </Button>
                        <Button
                            type="button"
                            onClick={confirmCrop}
                            disabled={busy || !area}
                            className="bg-[#094C81] hover:bg-[#073954]"
                        >
                            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            {job?.replaceId ? "Save crop" : "Crop & upload"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

export default NewsMediaField;
