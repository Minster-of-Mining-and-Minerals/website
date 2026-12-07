"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Crop, ExternalLink, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useCreateCardMutation, useGetCardsQuery, useUpdateCardMutation } from "@/redux/api/cardApi";
import { getFileUrl, getImageUrl } from "@/utils/fileUrl";
import {
    Field,
    OutlineButton,
    PrimaryButton,
    inputClass,
    linkHint,
    panelClass,
    textareaClass,
    useCroppedImageUpload,
} from "./adminUi";

type CardDraft = {
    title: string;
    description: string;
    button_name: string;
    button_url: string;
    attachment_id: string;
    imageUrl: string;
    sourceUrl: string;
};

const EMPTY: CardDraft = {
    title: "",
    description: "",
    button_name: "",
    button_url: "",
    attachment_id: "",
    imageUrl: "",
    sourceUrl: "",
};

const TEXT_KEYS = ["title", "description", "button_name", "button_url", "attachment_id"] as const;

export default function AdminCardManager() {
    const { data: cards, isLoading } = useGetCardsQuery();
    const [updateCard, { isLoading: isUpdating }] = useUpdateCardMutation();
    const [createCard, { isLoading: isCreating }] = useCreateCardMutation();

    const existing = cards?.[0] ?? null;

    const saved = useMemo<CardDraft>(() => {
        if (!existing) return EMPTY;
        const path = existing.attachment?.file_path;
        return {
            title: existing.title || "",
            description: existing.description || "",
            button_name: existing.button_name || "",
            button_url: existing.button_url || "",
            attachment_id: existing.attachment_id || "",
            imageUrl: path ? getImageUrl({ file_path: path }, "large") : "",
            sourceUrl: path ? getFileUrl(path) : "",
        };
    }, [existing]);

    const [card, setCard] = useState<CardDraft>(EMPTY);
    useEffect(() => setCard(saved), [saved]);

    const dirty = TEXT_KEYS.some((k) => card[k] !== saved[k]);
    const set = (p: Partial<CardDraft>) => setCard((c) => ({ ...c, ...p }));

    const image = useCroppedImageUpload(16 / 9, ({ attachment, localUrl }) =>
        set({ attachment_id: attachment.attachment_id, imageUrl: localUrl, sourceUrl: getFileUrl(attachment.file_path) })
    );

    const save = async () => {
        if (!card.title.trim()) {
            toast.error("Give the card a title");
            return;
        }
        const data = {
            title: card.title.trim(),
            description: card.description,
            button_name: card.button_name,
            button_url: card.button_url.trim(),
            ...(card.attachment_id ? { attachment_id: card.attachment_id } : {}),
        };
        try {
            if (existing) await updateCard({ id: existing.card_id, data }).unwrap();
            else await createCard(data).unwrap();
            toast.success("Feature card saved");
        } catch (e) {
            console.error(e);
            toast.error("Could not save the card");
        }
    };

    if (isLoading) {
        return (
            <div className="flex justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin text-[#8C6A0A]" />
            </div>
        );
    }

    const hint = linkHint(card.button_url);

    return (
        <div className="flex flex-col gap-5">
            {/* ---------- live preview: same look as the home page banner ---------- */}
            <section className={cn(panelClass, "p-4")}>
                <div className="flex items-center justify-between px-1 pb-3 text-xs text-[#6B7480]">
                    <span className="uppercase tracking-[.08em]">Live preview · as on the home page</span>
                    <a
                        href="/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#8C6A0A] hover:text-[#6B5108]"
                    >
                        View on site <ExternalLink className="h-3 w-3" />
                    </a>
                </div>
                <div className="relative overflow-hidden rounded-[20px] bg-[#111]">
                    {card.imageUrl && (
                        <img src={card.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-r from-black/90 to-black/50" />
                    <div className="relative flex flex-col items-start justify-between gap-6 p-7 lg:flex-row lg:items-center lg:p-12">
                        <div className="max-w-2xl">
                            <div className="text-lg font-bold leading-snug text-[#FFBF00] lg:text-3xl">
                                {card.title || "Card title"}
                            </div>
                            {card.description && (
                                <div className="mt-3 text-sm leading-relaxed text-[#E5E7EB] lg:text-[15px]">
                                    {card.description}
                                </div>
                            )}
                        </div>
                        {card.button_name && (
                            <span className="rounded-lg bg-[#B88F14] px-9 py-2.5 text-sm font-semibold text-white">
                                {card.button_name}
                            </span>
                        )}
                    </div>
                </div>
            </section>

            <div className="flex flex-wrap items-start gap-5">
                {/* ---------- text ---------- */}
                <section className={cn(panelClass, "flex min-w-0 flex-[2_1_480px] flex-col gap-3.5 p-5 sm:p-6")}>
                    <h2 className="text-base font-semibold">Text</h2>
                    <Field label="Title" counter={{ value: card.title.length, max: 60 }}>
                        <input className={inputClass} value={card.title} onChange={(e) => set({ title: e.target.value })} />
                    </Field>
                    <Field label="Description" counter={{ value: card.description.length, max: 220 }}>
                        <textarea
                            rows={3}
                            className={textareaClass}
                            value={card.description}
                            onChange={(e) => set({ description: e.target.value })}
                        />
                    </Field>
                    <div className="grid gap-3.5 sm:grid-cols-2">
                        <Field label="Button text">
                            <input
                                className={inputClass}
                                value={card.button_name}
                                onChange={(e) => set({ button_name: e.target.value })}
                            />
                        </Field>
                        <Field label="Button goes to" hint={hint.text} hintTone={hint.tone}>
                            <input
                                className={inputClass}
                                value={card.button_url}
                                placeholder="/investigating-in-ethiopia"
                                onChange={(e) => set({ button_url: e.target.value })}
                            />
                        </Field>
                    </div>
                </section>

                {/* ---------- background photo ---------- */}
                <section className={cn(panelClass, "flex min-w-0 flex-[1_1_260px] flex-col gap-3 p-5 sm:p-6")}>
                    <h2 className="text-base font-semibold">Background photo</h2>
                    {card.imageUrl ? (
                        <img src={card.imageUrl} alt="Current background" className="aspect-video w-full rounded-[10px] object-cover" />
                    ) : (
                        <div className="flex aspect-video w-full items-center justify-center rounded-[10px] bg-[#EEF0F3] text-xs text-[#6B7480]">
                            No photo yet
                        </div>
                    )}
                    <div className="flex gap-2">
                        <OutlineButton className="h-10 flex-1 text-[13px]" onClick={image.pick}>
                            <Upload className="h-3.5 w-3.5" /> {card.imageUrl ? "Replace" : "Add photo"}
                        </OutlineButton>
                        <OutlineButton
                            className="h-10 flex-1 text-[13px]"
                            onClick={() => image.recrop(card.sourceUrl || card.imageUrl, "feature-card.jpg")}
                            disabled={!card.imageUrl}
                            loading={image.preparing}
                        >
                            <Crop className="h-3.5 w-3.5" /> Adjust crop
                        </OutlineButton>
                    </div>
                    <p className="text-xs leading-normal text-[#6B7480]">
                        The left side is darkened so the text stays readable. Photos with the main subject on the right
                        work best.
                    </p>
                </section>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
                {dirty && <span className="mr-auto text-[13px] text-[#9A5B00]">You have unsaved changes</span>}
                <OutlineButton onClick={() => setCard(saved)} disabled={!dirty}>
                    Discard changes
                </OutlineButton>
                <PrimaryButton onClick={save} loading={isUpdating || isCreating} disabled={!dirty}>
                    Save card
                </PrimaryButton>
            </div>

            {image.dialog}
        </div>
    );
}
