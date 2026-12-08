"use client";

import { createElement, useMemo, useState } from "react";
import * as LucideIcons from "lucide-react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { LucideIconPicker } from "@/components/common/LucideIconPicker";
import { CompactImageField } from "@/components/common/CompactImageField";
import {
    useGetBackgroundsQuery,
    useCreateBackgroundMutation,
    useUpdateBackgroundMutation,
} from "@/redux/api/backgroundApi";
import type { Background } from "@/redux/types/background";
import { getImageUrl } from "@/utils/fileUrl";

type Img = { id: string | null; url: string | null; name?: string };
type Form = { icon: string; title: string; intro: string; content: string; front: Img; back: Img };

const INTRO_HINT = 200;
const EMPTY: Img = { id: null, url: null };

const fromBackground = (bg: Background | undefined): Form => {
    // First attachment is the front of the globe, second the back.
    const atts = [...(bg?.attachments ?? [])].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""));
    const img = (i: number): Img =>
        atts[i]
            ? {
                  id: atts[i].attachment_id,
                  url: atts[i].attachment?.file_path ? getImageUrl(atts[i].attachment, "medium") : null,
                  name: (atts[i].attachment as { file_name?: string } | null | undefined)?.file_name,
              }
            : EMPTY;
    return {
        icon: bg?.icon || "Globe2",
        title: bg?.title ?? "Ministry Background",
        intro: bg?.description ?? "",
        content: bg?.content ?? "",
        front: img(0),
        back: img(1),
    };
};

const same = (a: Form, b: Form) =>
    a.icon === b.icon &&
    a.title === b.title &&
    a.intro === b.intro &&
    a.content === b.content &&
    a.front.id === b.front.id &&
    a.back.id === b.back.id;

export default function AdminBackground() {
    const { data: backgrounds, isLoading, isError } = useGetBackgroundsQuery();
    const [createBackground, { isLoading: isCreating }] = useCreateBackgroundMutation();
    const [updateBackground, { isLoading: isUpdating }] = useUpdateBackgroundMutation();

    const bg = backgrounds?.[0];
    const saved = useMemo(() => fromBackground(bg), [bg]);
    const [form, setForm] = useState<Form>(saved);
    // Start again from the saved data whenever it reloads (e.g. after Save).
    const [base, setBase] = useState(saved);
    if (base !== saved) {
        setBase(saved);
        setForm(saved);
    }

    const dirty = !same(form, saved);
    const saving = isCreating || isUpdating;
    const set = (fields: Partial<Form>) => setForm((f) => ({ ...f, ...fields }));

    const save = async () => {
        if (!form.title.trim()) {
            toast.error("Add a title.");
            return;
        }
        if (form.back.id && !form.front.id) {
            toast.error("Add a front image first. The back image is shown second.");
            return;
        }
        const ids = [form.front.id, form.back.id].filter((x): x is string => !!x);
        const fields = { title: form.title.trim(), description: form.intro, icon: form.icon || "Globe2", content: form.content };
        try {
            if (bg) {
                await updateBackground({ id: bg.background_id, data: { ...fields, attachment_ids: ids } }).unwrap();
            } else {
                await createBackground({ ...fields, attachments: ids.map((attachment_id) => ({ attachment_id })) }).unwrap();
            }
            toast.success("Background saved");
        } catch (e: unknown) {
            toast.error((e as { data?: { message?: string } })?.data?.message || "Could not save. Please try again.");
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center rounded-xl border border-[#E6E8EC] bg-white py-24">
                <Loader2 className="h-6 w-6 animate-spin text-[#8C6A0A]" />
            </div>
        );
    }
    if (isError) {
        return (
            <div className="rounded-xl border border-[#E6E8EC] bg-white p-10 text-center text-[#5B6672]">
                Could not load the background. Refresh the page to try again.
            </div>
        );
    }

    const icon = (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[form.icon] ?? LucideIcons.FileText;
    const [firstWord, ...rest] = form.title.trim().split(/\s+/);

    return (
        <div className="flex flex-wrap items-start gap-5">
            {/* Form */}
            <section className="min-w-0 flex-[1_1_400px] rounded-xl border border-[#E6E8EC] bg-white">
                <div className="flex items-center justify-between border-b border-[#EEF0F3] px-5 py-4">
                    <h2 className="text-lg font-bold text-[#0B2A40]">Ministry background</h2>
                    {dirty && (
                        <span className="rounded-full bg-[#FDF1DC] px-2 py-0.5 text-xs font-bold text-[#7A3E00]">Unsaved changes</span>
                    )}
                </div>
                <div className="space-y-4 p-5">
                    <div className="flex flex-wrap items-end gap-3">
                        <div className="w-44 space-y-1.5">
                            <Label>Icon</Label>
                            <LucideIconPicker value={form.icon} onChange={(icon) => set({ icon })} />
                        </div>
                        <div className="min-w-[200px] flex-1 space-y-1.5">
                            <Label htmlFor="bg-title">Title</Label>
                            <Input id="bg-title" value={form.title} onChange={(e) => set({ title: e.target.value })} />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between">
                            <Label htmlFor="bg-intro">Short intro</Label>
                            <span className={`text-xs font-semibold ${form.intro.length > INTRO_HINT ? "text-[#7A3E00]" : "text-[#5B6672]"}`}>
                                {form.intro.length} / {INTRO_HINT}
                            </span>
                        </div>
                        <Textarea id="bg-intro" rows={3} value={form.intro} onChange={(e) => set({ intro: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="bg-content">Main text</Label>
                        <Textarea id="bg-content" rows={6} value={form.content} onChange={(e) => set({ content: e.target.value })} />
                    </div>
                    <div>
                        <div className="text-sm font-bold text-[#1F2933]">Globe images</div>
                        <p className="mb-2.5 mt-0.5 text-[13px] text-[#5B6672]">
                            The globe on the public page turns to show the front, then the back.
                        </p>
                        <div className="flex flex-wrap gap-3">
                            {(["front", "back"] as const).map((side) => (
                                <div key={side} className="min-w-[200px] flex-1 rounded-lg border border-[#E6E8EC] p-2.5">
                                    <CompactImageField
                                        label={side === "front" ? "Front" : "Back"}
                                        note={form[side].name}
                                        previewUrl={form[side].url}
                                        onChange={(id, url) => set({ [side]: { id, url, name: undefined } } as Partial<Form>)}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                <div className="flex justify-end gap-2 border-t border-[#EEF0F3] px-5 py-3">
                    <Button variant="outline" onClick={() => setForm(saved)} disabled={!dirty || saving}>
                        Discard
                    </Button>
                    <Button onClick={save} disabled={!dirty || saving} className="bg-[#8C6A0A] text-white hover:bg-[#6B5108]">
                        {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                        Save
                    </Button>
                </div>
            </section>

            {/* Live preview */}
            <aside aria-label="Public preview" className="min-w-0 flex-[1_1_340px] overflow-hidden rounded-xl border border-[#E6E8EC] bg-white lg:sticky lg:top-4">
                <div className="flex justify-between border-b border-[#EEF0F3] px-4 py-3.5 text-[13px] font-bold text-[#5B6672]">
                    <span>PREVIEW · as visitors see it</span>
                </div>
                <div className="flex flex-col items-center gap-6 bg-[#FAFBFC] px-6 py-7 text-center">
                    <div className="inline-flex items-center gap-2">
                        <span className="rounded-xl bg-[#FBF6E6] p-1.5">
                            {createElement(icon, { className: "h-6 w-6 text-[#8C6A0A]" })}
                        </span>
                        <span className="text-2xl font-bold text-[#0B2A40]">
                            {firstWord} {rest.length > 0 && <span className="text-[#8C6A0A]">{rest.join(" ")}</span>}
                        </span>
                    </div>
                    {form.intro && <p className="text-[15px] leading-relaxed text-[#3D4752]">{form.intro}</p>}
                    <div className="relative">
                        <div className="h-40 w-40 overflow-hidden rounded-full bg-[#0B2A40] shadow-[0_10px_30px_rgba(11,42,64,.25)]">
                            {form.front.url && (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={form.front.url} alt="Front of the globe" className="h-full w-full object-cover" />
                            )}
                        </div>
                        {form.back.url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                                src={form.back.url}
                                alt="Back of the globe"
                                className="absolute -bottom-1 -right-3 h-14 w-14 rounded-full border-[3px] border-white object-cover shadow"
                            />
                        )}
                    </div>
                    <p className="-mt-3 text-xs text-[#5B6672]">The globe turns between the front and back images.</p>
                    {form.content && <p className="text-sm leading-relaxed text-[#3D4752]">{form.content}</p>}
                </div>
            </aside>
        </div>
    );
}
