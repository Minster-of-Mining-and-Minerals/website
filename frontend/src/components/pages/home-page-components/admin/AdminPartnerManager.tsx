"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, GripVertical, Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useCreatePartnerMutation, useGetPartnersQuery, useUpdatePartnerMutation } from "@/redux/api/partnerApi";
import { useUploadAttachmentsMutation } from "@/redux/api/attachementApi";
import { getImageUrl } from "@/utils/fileUrl";
import { Field, OutlineButton, PrimaryButton, inputClass, panelClass, pickFiles } from "./adminUi";

type Logo = { key: string; attachment_id: string; url: string; name: string };

const DEFAULT_TITLE = "Our Partners";
const prettyName = (fileName = "") =>
    fileName
        .replace(/\.[^.]+$/, "")
        .replace(/[-_]+/g, " ")
        .trim() || "Logo";

let keySeq = 0;
const newKey = () => `logo-${++keySeq}`;

export default function AdminPartnerManager() {
    const { data: partners, isLoading } = useGetPartnersQuery();
    const [createPartner, { isLoading: isCreating }] = useCreatePartnerMutation();
    const [updatePartner, { isLoading: isUpdating }] = useUpdatePartnerMutation();
    const [uploadAttachments] = useUploadAttachmentsMutation();

    const existing = partners?.[0] ?? null;

    const saved = useMemo(() => {
        const logos: Logo[] = (existing?.attachments ?? [])
            .filter((a: any) => (a.category || "logo") === "logo" && a.attachment)
            .map((a: any) => ({
                key: a.partner_attachment_id || a.attachment.attachment_id,
                attachment_id: a.attachment.attachment_id,
                url: getImageUrl(a.attachment, "large"),
                name: prettyName(a.attachment.file_name),
            }));
        return {
            title: existing?.title || DEFAULT_TITLE,
            description: existing?.description || "",
            logos,
        };
    }, [existing]);

    const [title, setTitle] = useState(DEFAULT_TITLE);
    const [description, setDescription] = useState("");
    const [logos, setLogos] = useState<Logo[]>([]);
    const [dragKey, setDragKey] = useState<string | null>(null);
    const [uploading, setUploading] = useState(false);
    const [replacingKey, setReplacingKey] = useState<string | null>(null);
    const [dropActive, setDropActive] = useState(false);

    const reset = () => {
        setTitle(saved.title);
        setDescription(saved.description);
        setLogos(saved.logos);
    };
    useEffect(reset, [saved]); // eslint-disable-line react-hooks/exhaustive-deps

    const logosChanged = logos.map((l) => l.attachment_id).join() !== saved.logos.map((l) => l.attachment_id).join();
    const headingChanged = title !== saved.title || description !== saved.description;
    const dirty = logosChanged || headingChanged;

    /* ---------- logos ---------- */
    const uploadImages = async (files: File[]) => {
        const images = files.filter((f) => f.type.startsWith("image/"));
        if (images.length < files.length) toast.error("Only image files can be used as logos");
        if (!images.length) return [];
        const res = await uploadAttachments({ files: images }).unwrap();
        return (res.attachments || []).map((a, i) => ({
            key: newKey(),
            attachment_id: a.attachment_id,
            url: URL.createObjectURL(images[i] ?? images[0]),
            name: prettyName(a.file_name),
        }));
    };

    const addLogos = async (files: File[]) => {
        if (!files.length) return;
        setUploading(true);
        try {
            const added = await uploadImages(files);
            if (added.length) {
                setLogos((l) => [...l, ...added]);
                toast.success(`${added.length} logo${added.length > 1 ? "s" : ""} added: save to publish`);
            }
        } catch (e) {
            console.error(e);
            toast.error("Could not upload the logos");
        } finally {
            setUploading(false);
        }
    };

    const replaceLogo = async (key: string) => {
        const files = await pickFiles("image/*");
        if (!files.length) return;
        setReplacingKey(key);
        try {
            const [logo] = await uploadImages(files);
            if (logo) setLogos((l) => l.map((x) => (x.key === key ? logo : x)));
        } catch (e) {
            console.error(e);
            toast.error("Could not upload the logo");
        } finally {
            setReplacingKey(null);
        }
    };

    const move = (from: number, to: number) => {
        if (to < 0 || to >= logos.length || from === to) return;
        setLogos((l) => {
            const next = [...l];
            const [x] = next.splice(from, 1);
            next.splice(to, 0, x);
            return next;
        });
    };

    const save = async () => {
        if (!title.trim()) {
            toast.error("Give the section a title");
            return;
        }
        const data = {
            title: title.trim(),
            description,
            attachments: logos.map((l) => ({ attachment_id: l.attachment_id, category: "logo" as const })),
        };
        try {
            if (existing) await updatePartner({ id: existing.partner_id, data }).unwrap();
            else await createPartner(data).unwrap();
            toast.success("Partners saved");
        } catch (e) {
            console.error(e);
            toast.error("Could not save the partners");
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin text-[#8C6A0A]" />
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-5">
            {/* ---------- live preview ---------- */}
            <section className={cn(panelClass, "px-5 pb-6 pt-4 sm:px-6")}>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 text-xs text-[#6B7480]">
                    <span className="uppercase tracking-[.08em]">Live preview · as on the home page</span>
                    <span>Logos scroll sideways on the site, in this order</span>
                </div>
                <div className="text-2xl font-bold text-[#B88F14] sm:text-[26px]">{title || DEFAULT_TITLE}</div>
                <div className="mt-2 h-1 w-20 rounded-full bg-[#B88F14]" />
                {description && <div className="mt-3 text-[15px] text-[#4B5563]">{description}</div>}
                <div className="mt-5 flex items-center gap-10 overflow-x-auto px-2 py-1 sm:gap-14">
                    {logos.length ? (
                        logos.map((l) => (
                            <img key={l.key} src={l.url} alt={l.name} className="h-20 w-auto flex-none object-contain sm:h-24" />
                        ))
                    ) : (
                        <span className="text-sm text-[#6B7480]">
                            No logos yet: the section is hidden on the site until you add one.
                        </span>
                    )}
                </div>
            </section>

            <div className="flex flex-wrap items-start gap-5">
                {/* ---------- heading ---------- */}
                <section className={cn(panelClass, "flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 p-5 sm:p-6")}>
                    <h2 className="text-[17px] font-semibold">Section heading</h2>
                    <Field label="Title">
                        <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} />
                    </Field>
                    <Field label="Subtitle">
                        <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} />
                    </Field>
                </section>

                {/* ---------- logos ---------- */}
                <section className={cn(panelClass, "min-w-0 flex-[2_1_560px] p-5 sm:p-6")}>
                    <div className="mb-4">
                        <h2 className="text-[17px] font-semibold">Logos · {logos.length}</h2>
                        <p className="mt-1 text-[13px] text-[#6B7480]">
                            Drag a logo by <GripVertical className="inline h-3.5 w-3.5 align-[-2px]" />, or use the arrows, to
                            change its place. PNG or SVG with a transparent background works best.
                        </p>
                    </div>
                    <ul className="grid grid-cols-2 gap-3.5 md:grid-cols-3 xl:grid-cols-4">
                        {logos.map((l, i) => (
                            <li
                                key={l.key}
                                draggable
                                onDragStart={(e) => {
                                    setDragKey(l.key);
                                    e.dataTransfer.effectAllowed = "move";
                                    e.dataTransfer.setData("text/plain", l.key);
                                }}
                                onDragOver={(e) => {
                                    if (!dragKey) return;
                                    e.preventDefault();
                                    if (dragKey !== l.key) move(logos.findIndex((x) => x.key === dragKey), i);
                                }}
                                onDragEnd={() => setDragKey(null)}
                                className={cn(
                                    "overflow-hidden rounded-xl border border-[#E6E8EC] bg-white transition",
                                    dragKey === l.key && "border-[#E2CF8C] opacity-50"
                                )}
                            >
                                <div className="flex items-center justify-between border-b border-[#EEF0F3] px-2 py-1.5">
                                    <span className="flex cursor-grab items-center gap-1 text-xs text-[#55606B]">
                                        <GripVertical className="h-3.5 w-3.5 text-[#9AA3AD]" aria-hidden />
                                        Position {i + 1}
                                    </span>
                                    <span className="flex gap-0.5">
                                        <button
                                            type="button"
                                            onClick={() => move(i, i - 1)}
                                            disabled={i === 0}
                                            aria-label={`Move ${l.name} left`}
                                            className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F1F3F5] text-[#3A4652] disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                            <ArrowLeft className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => move(i, i + 1)}
                                            disabled={i === logos.length - 1}
                                            aria-label={`Move ${l.name} right`}
                                            className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F1F3F5] text-[#3A4652] disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                            <ArrowRight className="h-3.5 w-3.5" />
                                        </button>
                                    </span>
                                </div>
                                <div className="flex h-28 items-center justify-center bg-[#FAFAFB]">
                                    {replacingKey === l.key ? (
                                        <Loader2 className="h-6 w-6 animate-spin text-[#8C6A0A]" />
                                    ) : (
                                        <img src={l.url} alt={`${l.name} logo`} draggable={false} className="h-[84px] w-[84px] object-contain" />
                                    )}
                                </div>
                                <div className="flex border-t border-[#EEF0F3]">
                                    <button
                                        type="button"
                                        onClick={() => replaceLogo(l.key)}
                                        disabled={!!replacingKey}
                                        className="h-10 flex-1 bg-white text-[13px] hover:bg-[#F6F7F9]"
                                    >
                                        Replace
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setLogos((x) => x.filter((y) => y.key !== l.key))}
                                        className="h-10 flex-1 border-l border-[#EEF0F3] bg-white text-[13px] text-[#B42318] hover:bg-[#FEF3F2]"
                                    >
                                        Remove
                                    </button>
                                </div>
                            </li>
                        ))}
                        <li>
                            <button
                                type="button"
                                onClick={async () => addLogos(await pickFiles("image/*", true))}
                                onDragOver={(e) => {
                                    if (dragKey) return;
                                    e.preventDefault();
                                    setDropActive(true);
                                }}
                                onDragLeave={() => setDropActive(false)}
                                onDrop={(e) => {
                                    if (dragKey) return;
                                    e.preventDefault();
                                    setDropActive(false);
                                    addLogos(Array.from(e.dataTransfer.files));
                                }}
                                disabled={uploading}
                                className={cn(
                                    "flex min-h-[196px] w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#D9C88A] bg-[#FFFDF6] px-3 text-sm font-semibold text-[#7A5C08] transition hover:bg-[#FBF6E6]",
                                    dropActive && "border-[#8C6A0A] bg-[#FBF6E6]"
                                )}
                            >
                                {uploading ? (
                                    <Loader2 className="h-5 w-5 animate-spin" />
                                ) : (
                                    <span className="flex items-center gap-1">
                                        <Plus className="h-4 w-4" /> Add logos
                                    </span>
                                )}
                                <span className="mt-1 text-xs font-normal text-[#6B7480]">
                                    {uploading ? "Uploading…" : "several at once, or drop files here"}
                                </span>
                            </button>
                        </li>
                    </ul>
                </section>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
                {dirty && (
                    <span className="mr-auto text-[13px] text-[#9A5B00]">
                        {logosChanged ? "Order or logos changed: not saved yet" : "Heading changed: not saved yet"}
                    </span>
                )}
                <OutlineButton onClick={reset} disabled={!dirty}>
                    Discard changes
                </OutlineButton>
                <PrimaryButton onClick={save} loading={isUpdating || isCreating} disabled={!dirty || uploading}>
                    Save partners
                </PrimaryButton>
            </div>
        </div>
    );
}
