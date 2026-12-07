"use client";

// Shared pieces for the Home page and Footer admin screens:
// panels, fields, buttons, and a pick → crop → upload flow for photos.

import React, { useRef, useState } from "react";
import AspectCropper from "@/components/common/AspectCropper";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useUploadAttachmentsMutation, type Attachment } from "@/redux/api/attachementApi";
import { cropImageToFile, toLocalObjectUrl, type PixelArea } from "@/utils/cropImage";

/* ---------------- styles ---------------- */

export const panelClass = "rounded-2xl border border-[#E6E8EC] bg-white";
export const inputClass =
    "h-11 w-full rounded-[10px] border border-[#D5D9DF] bg-white px-3 text-sm font-normal text-[#0B2A40] outline-none transition focus:border-[#8C6A0A] focus:ring-2 focus:ring-[#FBF6E6] disabled:opacity-60";
export const textareaClass =
    "w-full resize-y rounded-[10px] border border-[#D5D9DF] bg-white px-3 py-2.5 text-sm font-normal leading-relaxed text-[#0B2A40] outline-none transition focus:border-[#8C6A0A] focus:ring-2 focus:ring-[#FBF6E6]";

type BtnProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean };

export function PrimaryButton({ className, loading, children, disabled, ...rest }: BtnProps) {
    return (
        <button
            type="button"
            disabled={disabled || loading}
            className={cn(
                "inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#8C6A0A] px-5 text-sm font-semibold text-white transition hover:bg-[#6B5108] disabled:cursor-not-allowed disabled:opacity-50",
                className
            )}
            {...rest}
        >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {children}
        </button>
    );
}

export function OutlineButton({ className, loading, children, disabled, ...rest }: BtnProps) {
    return (
        <button
            type="button"
            disabled={disabled || loading}
            className={cn(
                "inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-[#D5D9DF] bg-white px-4 text-sm text-[#0B2A40] transition hover:bg-[#F6F7F9] disabled:cursor-not-allowed disabled:opacity-50",
                className
            )}
            {...rest}
        >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {children}
        </button>
    );
}

export function DangerButton({ className, loading, children, disabled, ...rest }: BtnProps) {
    return (
        <button
            type="button"
            disabled={disabled || loading}
            className={cn(
                "inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-[#F1C4C4] bg-white px-3.5 text-sm text-[#B42318] transition hover:bg-[#FEF3F2] disabled:cursor-not-allowed disabled:opacity-50",
                className
            )}
            {...rest}
        >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {children}
        </button>
    );
}

export function Field({
    label,
    counter,
    hint,
    hintTone = "muted",
    children,
    className,
}: {
    label: string;
    counter?: { value: number; max: number };
    hint?: React.ReactNode;
    hintTone?: "muted" | "ok" | "warn";
    children: React.ReactNode;
    className?: string;
}) {
    const over = counter && counter.value > counter.max;
    return (
        <label className={cn("flex flex-col gap-1.5 text-[13px] font-semibold text-[#0B2A40]", className)}>
            <span className="flex justify-between gap-2">
                {label}
                {counter && (
                    <span className={cn("font-normal", over ? "text-[#B42318]" : "text-[#6B7480]")}>
                        {counter.value} / {counter.max}
                    </span>
                )}
            </span>
            {children}
            {hint && (
                <span
                    className={cn(
                        "text-xs font-normal",
                        hintTone === "ok" && "text-[#2F6B3A]",
                        hintTone === "warn" && "text-[#9A5B00]",
                        hintTone === "muted" && "text-[#6B7480]"
                    )}
                >
                    {hint}
                </span>
            )}
        </label>
    );
}

/** A short, honest hint about where a link goes. */
export function linkHint(url: string): { text: string; tone: "muted" | "ok" | "warn" } {
    const u = url.trim();
    if (!u) return { text: "Add a link, or the button goes nowhere.", tone: "warn" };
    if (/^https?:\/\//i.test(u)) return { text: "Opens another website in a new tab.", tone: "muted" };
    if (u.startsWith("/")) return { text: `Opens a page on this site: ${u}`, tone: "ok" };
    if (u === "#") return { text: "Placeholder link: it goes nowhere.", tone: "warn" };
    return { text: "Start with / for a page on this site, or https:// for another site.", tone: "warn" };
}

/* ---------------- file picking ---------------- */

/** Opens the system file picker without a visible input. */
export function pickFiles(accept: string, multiple = false): Promise<File[]> {
    return new Promise((resolve) => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = accept;
        input.multiple = multiple;
        input.onchange = () => resolve(Array.from(input.files || []));
        input.click();
    });
}

export type UploadedImage = { attachment: Attachment; localUrl: string };

type CropJob = { src: string; fileName: string };

/**
 * Pick a photo, crop it to the given aspect, upload it.
 * Render `dialog` somewhere in the component.
 */
export function useCroppedImageUpload(aspect: number, onUploaded: (img: UploadedImage) => void) {
    const [uploadAttachments] = useUploadAttachmentsMutation();
    const [job, setJob] = useState<CropJob | null>(null);
    const [area, setArea] = useState<PixelArea | null>(null);
    const [busy, setBusy] = useState(false);
    const [preparing, setPreparing] = useState(false);
    const cb = useRef(onUploaded);
    cb.current = onUploaded;

    const start = (src: string, fileName: string) => {
        setArea(null);
        setJob({ src, fileName });
    };

    /** Choose a new photo from the computer. */
    const pick = async () => {
        const [file] = await pickFiles("image/*");
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            toast.error("Please choose an image file");
            return;
        }
        start(URL.createObjectURL(file), file.name);
    };

    /** Crop the current photo again, from its full-size original. */
    const recrop = async (url: string, fileName = "image.jpg") => {
        if (!url) return;
        setPreparing(true);
        try {
            start(await toLocalObjectUrl(url), fileName);
        } catch {
            toast.error("Could not open this image for cropping");
        } finally {
            setPreparing(false);
        }
    };

    const close = () => {
        if (job?.src.startsWith("blob:")) URL.revokeObjectURL(job.src);
        setJob(null);
    };

    const confirm = async () => {
        if (!job || !area) return;
        setBusy(true);
        try {
            const file = await cropImageToFile(job.src, area, job.fileName);
            const res = await uploadAttachments({ files: [file] }).unwrap();
            const attachment = res.attachments?.[0];
            if (!attachment) throw new Error("No attachment returned");
            cb.current({ attachment, localUrl: URL.createObjectURL(file) });
            close();
        } catch (err) {
            console.error(err);
            toast.error("Could not crop or upload the image");
        } finally {
            setBusy(false);
        }
    };

    const ratioLabel = aspect === 16 / 9 ? "16:9" : `${Math.round(aspect * 100) / 100}:1`;

    const dialog = (
        <Dialog open={!!job} onOpenChange={(open) => !open && !busy && close()}>
            <DialogContent className="sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>Crop photo ({ratioLabel})</DialogTitle>
                    <DialogDescription>Drag the box to move it, and drag its edges or corners to resize it.</DialogDescription>
                </DialogHeader>
                {job && <AspectCropper key={job.src} src={job.src} aspect={aspect} onChange={setArea} />}
                <DialogFooter>
                    <OutlineButton onClick={close} disabled={busy}>
                        Cancel
                    </OutlineButton>
                    <PrimaryButton onClick={confirm} disabled={!area} loading={busy}>
                        Crop &amp; use photo
                    </PrimaryButton>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );

    return { pick, recrop, preparing, dialog };
}
