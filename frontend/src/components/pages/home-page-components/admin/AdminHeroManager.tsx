"use client";

import React, { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Crop, GripVertical, ImageIcon, Loader2, Plus, Upload } from "lucide-react";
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
import {
    useCreateSliderMutation,
    useDeleteSliderMutation,
    useGetSlidersQuery,
    useUpdateSliderMutation,
} from "@/redux/api/sliderApi";
import type { Slider } from "@/redux/types/slider";
import { getFileUrl, getImageUrl } from "@/utils/fileUrl";
import {
    DangerButton,
    Field,
    OutlineButton,
    PrimaryButton,
    inputClass,
    linkHint,
    panelClass,
    textareaClass,
    useCroppedImageUpload,
} from "./adminUi";

type Draft = {
    title: string;
    description: string;
    attachment_id: string;
    imageUrl: string;
    sourceUrl: string;
};

type Buttons = { button_name: string; button_url: string; button2_name: string; button2_url: string };

const DEFAULT_BUTTONS: Buttons = {
    button_name: "Invest in Ethiopia",
    button_url: "/investigating-in-ethiopia",
    button2_name: "Our Services",
    button2_url: "/services",
};

const fromServer = (s: Slider): Draft => ({
    title: s.title || "",
    description: s.description || "",
    attachment_id: s.attachment_id || "",
    imageUrl: s.attachment?.file_path ? getImageUrl({ file_path: s.attachment.file_path }, "large") : "",
    sourceUrl: s.attachment?.file_path ? getFileUrl(s.attachment.file_path) : "",
});

const sameDraft = (a: Draft, b: Draft) =>
    a.title === b.title && a.description === b.description && a.attachment_id === b.attachment_id;

const buttonsOf = (s?: Slider): Buttons => ({
    button_name: s?.button_name || DEFAULT_BUTTONS.button_name,
    button_url: s?.button_url || DEFAULT_BUTTONS.button_url,
    button2_name: s?.button2_name || DEFAULT_BUTTONS.button2_name,
    button2_url: s?.button2_url || DEFAULT_BUTTONS.button2_url,
});

export default function AdminHeroManager() {
    const { data: serverSlides = [], isLoading } = useGetSlidersQuery();
    const [createSlider, { isLoading: isCreating }] = useCreateSliderMutation();
    const [updateSlider] = useUpdateSliderMutation();
    const [deleteSlider, { isLoading: isDeleting }] = useDeleteSliderMutation();

    const byId = useMemo(() => new Map(serverSlides.map((s) => [s.slider_id, s])), [serverSlides]);

    /* ---------- order (local while dragging) ---------- */
    const serverOrder = useMemo(
        () => [...serverSlides].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((s) => s.slider_id),
        [serverSlides]
    );
    const [order, setOrder] = useState<string[]>([]);
    const [dragId, setDragId] = useState<string | null>(null);
    const [savingOrder, setSavingOrder] = useState(false);
    // The order just saved, kept on screen until the refetched list agrees.
    const [pendingOrder, setPendingOrder] = useState<string[] | null>(null);
    useEffect(() => {
        if (dragId) return;
        if (pendingOrder) {
            if (pendingOrder.join() !== serverOrder.join()) return;
            setPendingOrder(null);
        }
        setOrder(serverOrder);
    }, [serverOrder, dragId, pendingOrder]);

    /* ---------- selection and drafts ---------- */
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [drafts, setDrafts] = useState<Record<string, Draft>>({});
    const [saving, setSaving] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);

    useEffect(() => {
        if (order.length && (!selectedId || !order.includes(selectedId))) setSelectedId(order[0]);
        if (!order.length) setSelectedId(null);
    }, [order, selectedId]);

    const draftOf = (id: string): Draft | null => {
        const s = byId.get(id);
        if (!s) return null;
        return drafts[id] ?? fromServer(s);
    };
    const isDirty = (id: string) => {
        const s = byId.get(id);
        return !!(s && drafts[id] && !sameDraft(drafts[id], fromServer(s)));
    };

    const selected = selectedId ? byId.get(selectedId) : undefined;
    const cur = selectedId ? draftOf(selectedId) : null;
    const curIndex = selectedId ? order.indexOf(selectedId) : -1;

    const patch = (p: Partial<Draft>) => {
        if (!selectedId || !cur) return;
        setDrafts((d) => ({ ...d, [selectedId]: { ...cur, ...p } }));
    };

    /* ---------- shared buttons ---------- */
    const serverButtons = useMemo(() => buttonsOf(serverSlides[0]), [serverSlides]);
    const [buttons, setButtons] = useState<Buttons>(DEFAULT_BUTTONS);
    const [buttonsOpen, setButtonsOpen] = useState(false);
    const [savingButtons, setSavingButtons] = useState(false);
    useEffect(() => setButtons(serverButtons), [serverButtons]);
    const buttonsDirty = (Object.keys(buttons) as (keyof Buttons)[]).some((k) => buttons[k] !== serverButtons[k]);

    /* ---------- image ---------- */
    const image = useCroppedImageUpload(16 / 9, ({ attachment, localUrl }) =>
        patch({
            attachment_id: attachment.attachment_id,
            imageUrl: localUrl,
            sourceUrl: getFileUrl(attachment.file_path),
        })
    );

    /* ---------- actions ---------- */
    const saveSlide = async () => {
        if (!selectedId || !cur) return;
        if (!cur.title.trim()) {
            toast.error("Give the slide a title");
            return;
        }
        setSaving(true);
        try {
            await updateSlider({
                id: selectedId,
                data: {
                    title: cur.title.trim(),
                    description: cur.description,
                    ...(cur.attachment_id ? { attachment_id: cur.attachment_id } : {}),
                },
            }).unwrap();
            toast.success(`Slide ${curIndex + 1} saved`);
        } catch (e) {
            console.error(e);
            toast.error("Could not save the slide");
        } finally {
            setSaving(false);
        }
    };

    const discardSlide = () => {
        if (!selectedId) return;
        setDrafts(({ [selectedId]: _drop, ...rest }) => rest);
    };

    const addSlide = async () => {
        try {
            const created = await createSlider({
                title: "New slide",
                description: "Describe this slide in one or two sentences.",
                order: order.length,
                ...buttons,
            }).unwrap();
            if (created?.slider_id) setSelectedId(created.slider_id);
            toast.success("Slide added: give it a title and a photo");
        } catch (e) {
            console.error(e);
            toast.error("Could not add a slide");
        }
    };

    const removeSlide = async () => {
        if (!selectedId) return;
        try {
            await deleteSlider(selectedId).unwrap();
            discardSlide();
            setConfirmDelete(false);
            toast.success("Slide deleted");
        } catch (e) {
            console.error(e);
            toast.error("Could not delete the slide");
        }
    };

    const persistOrder = async (next: string[]) => {
        const changed = next
            .map((id, i) => ({ id, i }))
            .filter(({ id, i }) => (byId.get(id)?.order ?? -1) !== i);
        if (!changed.length) return;
        setSavingOrder(true);
        setPendingOrder(next);
        try {
            await Promise.all(changed.map(({ id, i }) => updateSlider({ id, data: { order: i } }).unwrap()));
            toast.success("Slide order saved");
        } catch (e) {
            console.error(e);
            toast.error("Could not save the new order");
            setPendingOrder(null);
        } finally {
            setSavingOrder(false);
        }
    };

    const move = (from: number, to: number) => {
        if (to < 0 || to >= order.length) return;
        const next = [...order];
        const [id] = next.splice(from, 1);
        next.splice(to, 0, id);
        setOrder(next);
        return next;
    };

    const moveSelected = (dir: -1 | 1) => {
        const next = move(curIndex, curIndex + dir);
        if (next) persistOrder(next);
    };

    const saveButtons = async () => {
        setSavingButtons(true);
        try {
            await Promise.all(serverSlides.map((s) => updateSlider({ id: s.slider_id, data: buttons }).unwrap()));
            toast.success("Buttons saved on every slide");
        } catch (e) {
            console.error(e);
            toast.error("Could not save the buttons");
        } finally {
            setSavingButtons(false);
        }
    };

    /* ---------- render ---------- */
    if (isLoading) {
        return (
            <div className="flex justify-center p-12">
                <Loader2 className="h-8 w-8 animate-spin text-[#8C6A0A]" />
            </div>
        );
    }

    if (!order.length) {
        return (
            <div className={cn(panelClass, "flex flex-col items-center gap-3 p-12 text-center")}>
                <ImageIcon className="h-10 w-10 text-[#9AA3AD]" />
                <p className="text-sm text-[#55606B]">There are no slides yet. The home page needs at least one.</p>
                <PrimaryButton onClick={addSlide} loading={isCreating}>
                    <Plus className="h-4 w-4" /> Add the first slide
                </PrimaryButton>
            </div>
        );
    }

    return (
        <div className="grid items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)]">
            {/* ---------- slide list ---------- */}
            <aside className={cn(panelClass, "flex flex-col gap-2 p-4")}>
                <div className="flex items-center justify-between px-1 pb-1.5">
                    <span className="text-sm font-semibold">Slides · {order.length}</span>
                    <span className="flex items-center gap-1.5 text-xs text-[#6B7480]">
                        {savingOrder && <Loader2 className="h-3 w-3 animate-spin" />}
                        Drag to reorder
                    </span>
                </div>
                <ul className="flex flex-col gap-2" aria-label="Slides">
                    {order.map((id, i) => {
                        const d = draftOf(id);
                        if (!d) return null;
                        const active = id === selectedId;
                        return (
                            <li
                                key={id}
                                draggable
                                onDragStart={(e) => {
                                    setDragId(id);
                                    e.dataTransfer.effectAllowed = "move";
                                }}
                                onDragOver={(e) => {
                                    e.preventDefault();
                                    if (dragId && dragId !== id) move(order.indexOf(dragId), i);
                                }}
                                onDragEnd={() => {
                                    setDragId(null);
                                    persistOrder(order);
                                }}
                                className={cn(dragId === id && "opacity-50")}
                            >
                                <button
                                    type="button"
                                    onClick={() => setSelectedId(id)}
                                    aria-current={active ? "true" : undefined}
                                    className={cn(
                                        "flex min-h-14 w-full items-center gap-2.5 rounded-[10px] border p-2 text-left transition",
                                        active
                                            ? "border-[#E2CF8C] bg-[#FBF6E6]"
                                            : "border-transparent hover:bg-[#F6F7F9]"
                                    )}
                                >
                                    <GripVertical className="h-4 w-4 flex-none cursor-grab text-[#9AA3AD]" aria-hidden />
                                    {d.imageUrl ? (
                                        <img src={d.imageUrl} alt="" className="h-10 w-[72px] flex-none rounded-md object-cover" />
                                    ) : (
                                        <span className="flex h-10 w-[72px] flex-none items-center justify-center rounded-md bg-[#EEF0F3]">
                                            <ImageIcon className="h-4 w-4 text-[#9AA3AD]" />
                                        </span>
                                    )}
                                    <span className="min-w-0">
                                        <span className="block text-xs text-[#6B7480]">
                                            Slide {i + 1}
                                            {isDirty(id) && <span className="ml-1.5 text-[#9A5B00]">· unsaved</span>}
                                        </span>
                                        <span className="block truncate text-[13px] font-semibold">{d.title || "Untitled"}</span>
                                    </span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
                <button
                    type="button"
                    onClick={addSlide}
                    disabled={isCreating}
                    className="mt-1 flex h-11 items-center justify-center gap-2 rounded-[10px] border border-dashed border-[#C9B676] bg-[#FFFDF6] text-sm font-semibold text-[#7A5C08] transition hover:bg-[#FBF6E6] disabled:opacity-60"
                >
                    {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                    Add slide
                </button>
            </aside>

            {cur && selected && (
                <div className="flex min-w-0 flex-col gap-5">
                    {/* ---------- live preview ---------- */}
                    <div className={cn(panelClass, "overflow-hidden")}>
                        <div className="relative aspect-[4/3] bg-[#0B2A40] sm:aspect-[21/8]">
                            {cur.imageUrl && (
                                <img src={cur.imageUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
                            )}
                            <div className="absolute inset-0 bg-[rgba(5,20,32,.55)]" />
                            <div className="absolute inset-x-5 bottom-5 flex max-w-[560px] flex-col gap-2.5 text-white sm:inset-x-9 sm:bottom-8">
                                <span className="text-xs uppercase tracking-[.08em] text-[#F3DE95]">
                                    Live preview · slide {curIndex + 1}
                                </span>
                                <div className="text-xl font-bold leading-tight sm:text-[30px]">{cur.title || "Untitled"}</div>
                                {cur.description && (
                                    <div className="line-clamp-3 text-sm leading-normal text-[#E5EAEF] sm:text-[15px]">
                                        {cur.description}
                                    </div>
                                )}
                                <div className="mt-1 flex flex-wrap gap-2.5">
                                    <span className="rounded-lg bg-[#C9A227] px-4 py-2 text-sm font-semibold text-[#1B1402]">
                                        {buttons.button_name}
                                    </span>
                                    <span className="rounded-lg border border-white/70 px-4 py-2 text-sm">{buttons.button2_name}</span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* ---------- editor ---------- */}
                    <section className={cn(panelClass, "flex flex-col gap-4 p-5 sm:p-6")}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <h2 className="text-[17px] font-semibold">Edit slide {curIndex + 1}</h2>
                                <span className="flex gap-1">
                                    <button
                                        type="button"
                                        onClick={() => moveSelected(-1)}
                                        disabled={curIndex <= 0 || savingOrder}
                                        aria-label="Move slide earlier"
                                        className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F1F3F5] text-[#3A4652] disabled:opacity-35"
                                    >
                                        <ArrowUp className="h-4 w-4" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => moveSelected(1)}
                                        disabled={curIndex >= order.length - 1 || savingOrder}
                                        aria-label="Move slide later"
                                        className="flex h-8 w-8 items-center justify-center rounded-md bg-[#F1F3F5] text-[#3A4652] disabled:opacity-35"
                                    >
                                        <ArrowDown className="h-4 w-4" />
                                    </button>
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <DangerButton onClick={() => setConfirmDelete(true)}>Delete</DangerButton>
                                {isDirty(selected.slider_id) && (
                                    <OutlineButton className="h-10" onClick={discardSlide}>
                                        Discard
                                    </OutlineButton>
                                )}
                                <PrimaryButton
                                    className="h-10"
                                    onClick={saveSlide}
                                    loading={saving}
                                    disabled={!isDirty(selected.slider_id)}
                                >
                                    Save slide
                                </PrimaryButton>
                            </div>
                        </div>

                        <div className="flex flex-wrap gap-5">
                            <div className="flex min-w-0 flex-[2_1_340px] flex-col gap-3.5">
                                <Field label="Title" counter={{ value: cur.title.length, max: 80 }}>
                                    <input
                                        className={inputClass}
                                        value={cur.title}
                                        onChange={(e) => patch({ title: e.target.value })}
                                    />
                                </Field>
                                <Field label="Description" counter={{ value: cur.description.length, max: 220 }}>
                                    <textarea
                                        rows={4}
                                        className={textareaClass}
                                        value={cur.description}
                                        onChange={(e) => patch({ description: e.target.value })}
                                    />
                                </Field>
                            </div>
                            <div className="flex min-w-0 flex-[1_1_220px] flex-col gap-1.5">
                                <span className="text-[13px] font-semibold">Image</span>
                                {cur.imageUrl ? (
                                    <img src={cur.imageUrl} alt="" className="aspect-video w-full rounded-[10px] object-cover" />
                                ) : (
                                    <div className="flex aspect-video w-full items-center justify-center rounded-[10px] bg-[#EEF0F3] text-xs text-[#6B7480]">
                                        No photo yet
                                    </div>
                                )}
                                <div className="flex gap-2">
                                    <OutlineButton className="h-10 flex-1 text-[13px]" onClick={image.pick}>
                                        <Upload className="h-3.5 w-3.5" /> {cur.imageUrl ? "Replace" : "Add photo"}
                                    </OutlineButton>
                                    <OutlineButton
                                        className="h-10 flex-1 text-[13px]"
                                        onClick={() => image.recrop(cur.sourceUrl || cur.imageUrl, `slide-${curIndex + 1}.jpg`)}
                                        disabled={!cur.imageUrl}
                                        loading={image.preparing}
                                    >
                                        <Crop className="h-3.5 w-3.5" /> Crop
                                    </OutlineButton>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* ---------- shared buttons ---------- */}
                    <section className={cn(panelClass, "px-5 py-4 sm:px-6")}>
                        <button
                            type="button"
                            onClick={() => setButtonsOpen((o) => !o)}
                            aria-expanded={buttonsOpen}
                            className="flex w-full items-center gap-2 text-left text-[15px] font-semibold"
                        >
                            <ChevronDown className={cn("h-4 w-4 transition", buttonsOpen ? "" : "-rotate-90")} />
                            Buttons on every slide
                            <span className="truncate text-[13px] font-normal text-[#6B7480]">
                                · {buttons.button_name}, {buttons.button2_name}
                            </span>
                            {buttonsDirty && <span className="ml-auto text-xs font-normal text-[#9A5B00]">unsaved</span>}
                        </button>
                        {buttonsOpen && (
                            <div className="mt-4 flex flex-col gap-4">
                                <div className="grid gap-3 sm:grid-cols-2">
                                    <Field label="Primary button">
                                        <input
                                            className={inputClass}
                                            value={buttons.button_name}
                                            onChange={(e) => setButtons({ ...buttons, button_name: e.target.value })}
                                        />
                                    </Field>
                                    <Field label="Link" hint={linkHint(buttons.button_url).text} hintTone={linkHint(buttons.button_url).tone}>
                                        <input
                                            className={inputClass}
                                            value={buttons.button_url}
                                            onChange={(e) => setButtons({ ...buttons, button_url: e.target.value })}
                                        />
                                    </Field>
                                    <Field label="Secondary button">
                                        <input
                                            className={inputClass}
                                            value={buttons.button2_name}
                                            onChange={(e) => setButtons({ ...buttons, button2_name: e.target.value })}
                                        />
                                    </Field>
                                    <Field label="Link" hint={linkHint(buttons.button2_url).text} hintTone={linkHint(buttons.button2_url).tone}>
                                        <input
                                            className={inputClass}
                                            value={buttons.button2_url}
                                            onChange={(e) => setButtons({ ...buttons, button2_url: e.target.value })}
                                        />
                                    </Field>
                                </div>
                                <div className="flex justify-end gap-2">
                                    {buttonsDirty && (
                                        <OutlineButton className="h-10" onClick={() => setButtons(serverButtons)}>
                                            Discard
                                        </OutlineButton>
                                    )}
                                    <PrimaryButton className="h-10" onClick={saveButtons} loading={savingButtons} disabled={!buttonsDirty}>
                                        Save buttons
                                    </PrimaryButton>
                                </div>
                            </div>
                        )}
                    </section>
                </div>
            )}

            {image.dialog}

            <Dialog open={confirmDelete} onOpenChange={(o) => !isDeleting && setConfirmDelete(o)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>Delete slide {curIndex + 1}?</DialogTitle>
                        <DialogDescription>
                            “{cur?.title || "Untitled"}” will be removed from the home page. This cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <OutlineButton onClick={() => setConfirmDelete(false)} disabled={isDeleting}>
                            Cancel
                        </OutlineButton>
                        <button
                            type="button"
                            onClick={removeSlide}
                            disabled={isDeleting}
                            className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-[#B42318] px-5 text-sm font-semibold text-white hover:bg-[#912018] disabled:opacity-50"
                        >
                            {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
                            Delete slide
                        </button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
