"use client";

import { useId, useState } from "react";
import { ImageIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useUploadAttachmentsMutation } from "@/redux/api/attachementApi";

/**
 * A small image picker: a thumbnail with Replace / Remove.
 * It uploads a new file right away but never deletes the old one, so
 * pressing Discard in the parent form leaves the saved image intact.
 */
export function CompactImageField({
    label,
    note,
    previewUrl,
    onChange,
    shape = "square",
    size = 64,
    layout = "row",
    removable = true,
}: {
    label: string;
    note?: string;
    /** Current image to show, or null for none. */
    previewUrl: string | null;
    /** Called with the new attachment id and a local preview URL, or nulls on remove. */
    onChange: (attachmentId: string | null, previewUrl: string | null) => void;
    shape?: "square" | "circle";
    size?: number;
    /** "row": thumbnail beside the text. "icon": just the thumbnail, links under it. */
    layout?: "row" | "icon";
    /** Set false when an image is required: only Replace is offered. */
    removable?: boolean;
}) {
    const inputId = useId();
    const [upload, { isLoading }] = useUploadAttachmentsMutation();
    const [broken, setBroken] = useState(false);

    const pick = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        e.target.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            toast.error("Please choose an image file.");
            return;
        }
        try {
            const res = await upload({ files: [file] }).unwrap();
            const uploaded = res.attachments?.[0];
            if (!uploaded) throw new Error("no file");
            setBroken(false);
            onChange(uploaded.attachment_id, URL.createObjectURL(file));
        } catch {
            toast.error(`Could not upload ${file.name}.`);
        }
    };

    const radius = shape === "circle" ? "rounded-full" : "rounded-lg";
    const thumb = (
        <div
            className={`${radius} relative flex flex-none items-center justify-center overflow-hidden border border-[#E6E8EC] bg-[#FBF6E6] text-[#8C6A0A]`}
            style={{ width: size, height: size }}
        >
            {isLoading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
            ) : previewUrl && !broken ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={previewUrl} alt="" className="h-full w-full object-cover" onError={() => setBroken(true)} />
            ) : (
                <ImageIcon className="h-5 w-5" aria-hidden />
            )}
        </div>
    );

    const actions = (
        <div className="flex gap-3 text-[13px] font-bold">
            <label htmlFor={inputId} className="cursor-pointer text-[#8C6A0A] hover:text-[#6B5108]">
                {previewUrl ? "Replace" : "Upload"}
            </label>
            {previewUrl && removable && (
                <button
                    type="button"
                    onClick={() => onChange(null, null)}
                    className="text-[#B42318] hover:text-[#8A1C12]"
                >
                    Remove
                </button>
            )}
        </div>
    );

    return (
        <div className={layout === "row" ? "flex items-center gap-3" : "flex flex-col items-center gap-1.5"}>
            <input id={inputId} type="file" accept="image/*" className="sr-only" onChange={pick} disabled={isLoading} aria-label={`${label}: choose an image`} />
            {thumb}
            {layout === "row" ? (
                <div className="min-w-0">
                    <div className="text-sm font-bold text-[#1F2933]">{label}</div>
                    {note && <div className="truncate text-xs text-[#5B6672]">{note}</div>}
                    <div className="mt-1">{actions}</div>
                </div>
            ) : (
                actions
            )}
        </div>
    );
}
