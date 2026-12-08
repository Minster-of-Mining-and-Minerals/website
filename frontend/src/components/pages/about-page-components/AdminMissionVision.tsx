"use client";

import { createElement, useMemo, useState } from "react";
import * as LucideIcons from "lucide-react";
import { ChevronLeft, ChevronRight, GripVertical, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { LucideIconPicker } from "@/components/common/LucideIconPicker";
import { CompactImageField } from "@/components/common/CompactImageField";
import {
    useGetStrategiesQuery,
    useCreateStrategyMutation,
    useUpdateStrategyMutation,
} from "@/redux/api/strategyApi";
import type { CreateStrategyPayload, Strategy, StrategySection } from "@/redux/types/strategy";
import { getImageUrl } from "@/utils/fileUrl";
import { parseCoreValue } from "@/utils/coreValue";

type Img = { id: string | null; url: string | null };
type Value = { key: string; name: string; text: string; icon: string };
type Form = {
    title: string;
    description: string;
    mission: string;
    vision: string;
    missionImg: Img;
    visionImg: Img;
    valuesImg: Img;
    values: Value[];
};

const DEFAULT_TITLE = "Our Mission, Vision & Core Values";
let keySeq = 0;
const newKey = () => `v${Date.now()}-${keySeq++}`;

const imgOf = (sec?: StrategySection): Img => ({
    id: sec?.attachment_id ?? null,
    url: sec?.attachment?.file_path ? getImageUrl(sec.attachment, "thumb") : null,
});

const fromStrategy = (s: Strategy | undefined): Form => {
    const sec = (type: StrategySection["type"]) => s?.sections?.find((x) => x.type === type);
    const values = sec("core_values")?.core_values ?? [];
    return {
        title: s?.title ?? DEFAULT_TITLE,
        description: s?.description ?? "",
        mission: sec("mission")?.content ?? "",
        vision: sec("vision")?.content ?? "",
        missionImg: imgOf(sec("mission")),
        visionImg: imgOf(sec("vision")),
        valuesImg: imgOf(sec("core_values")),
        values: values.map((v, i) => ({ key: v.value_id ?? `saved-${i}`, ...parseCoreValue(v), icon: v.icon ?? "" })),
    };
};

/** Names of the parts that differ from what is saved, for the save bar. */
const changedParts = (a: Form, b: Form): string[] => {
    const out: string[] = [];
    if (a.title !== b.title || a.description !== b.description) out.push("Heading");
    if (a.mission !== b.mission || a.missionImg.id !== b.missionImg.id) out.push("Mission");
    if (a.vision !== b.vision || a.visionImg.id !== b.visionImg.id) out.push("Vision");
    const vals = (f: Form) => JSON.stringify([f.valuesImg.id, f.values.map(({ name, text, icon }) => [name, text, icon])]);
    if (vals(a) !== vals(b)) out.push("Core values");
    return out;
};

const iconFor = (name: string) =>
    (LucideIcons as unknown as Record<string, React.ComponentType<{ className?: string }>>)[name] ?? LucideIcons.Gem;

export default function AdminMissionVision() {
    const { data, isLoading, isError } = useGetStrategiesQuery();
    const [createStrategy, { isLoading: isCreating }] = useCreateStrategyMutation();
    const [updateStrategy, { isLoading: isUpdating }] = useUpdateStrategyMutation();

    const strategy = data?.[0];
    const saved = useMemo(() => fromStrategy(strategy), [strategy]);
    const [form, setForm] = useState<Form>(saved);
    const [openKey, setOpenKey] = useState<string | null>(null);
    const [dragKey, setDragKey] = useState<string | null>(null);
    // Start again from the saved data whenever it reloads (e.g. after Save).
    const [base, setBase] = useState(saved);
    if (base !== saved) {
        setBase(saved);
        setForm(saved);
    }

    const changes = changedParts(form, saved);
    const saving = isCreating || isUpdating;
    const set = (fields: Partial<Form>) => setForm((f) => ({ ...f, ...fields }));

    const values = form.values;
    const current = values.find((v) => v.key === openKey) ?? values[0] ?? null;
    const currentIndex = current ? values.indexOf(current) : -1;

    const setValue = (key: string, fields: Partial<Value>) =>
        set({ values: values.map((v) => (v.key === key ? { ...v, ...fields } : v)) });
    const addValue = () => {
        const v: Value = { key: newKey(), name: "", text: "", icon: "" };
        set({ values: [...values, v] });
        setOpenKey(v.key);
    };
    const removeValue = (key: string) => {
        const i = values.findIndex((v) => v.key === key);
        const next = values.filter((v) => v.key !== key);
        set({ values: next });
        setOpenKey(next[Math.max(0, i - 1)]?.key ?? null);
    };
    const move = (from: number, to: number) => {
        if (to < 0 || to >= values.length || from === to) return;
        const next = [...values];
        const [item] = next.splice(from, 1);
        next.splice(to, 0, item);
        set({ values: next });
    };

    const save = async () => {
        const blank = values.findIndex((v) => !v.name.trim());
        if (blank >= 0) {
            setOpenKey(values[blank].key);
            toast.error(`Core value ${blank + 1} needs a name.`);
            return;
        }
        const missingIcon = (
            [
                [form.missionImg.id, "Mission"],
                [form.visionImg.id, "Vision"],
                [form.valuesImg.id, "Core values"],
            ] as const
        ).find(([id]) => !id);
        if (missingIcon) {
            toast.error(`Upload an icon for ${missingIcon[1]} first.`);
            return;
        }
        const payload: CreateStrategyPayload = {
            title: form.title.trim() || DEFAULT_TITLE,
            description: form.description,
            sections: [
                { type: "mission", title: "Our Mission", attachment_id: form.missionImg.id, content: form.mission },
                { type: "vision", title: "Our Vision", attachment_id: form.visionImg.id, content: form.vision },
                {
                    type: "core_values",
                    title: "Core Values",
                    attachment_id: form.valuesImg.id,
                    core_values: values.map((v) => ({ title: v.name.trim(), content: v.text.trim(), icon: v.icon || null })),
                },
            ],
        };
        try {
            if (strategy) await updateStrategy({ id: strategy.strategy_id, data: payload }).unwrap();
            else await createStrategy(payload).unwrap();
            toast.success("Mission & values saved");
        } catch {
            toast.error("Could not save. Please try again.");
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
                Could not load mission and values. Refresh the page to try again.
            </div>
        );
    }

    return (
        <div className="space-y-5">
            {/* Heading */}
            <section className="flex flex-wrap gap-4 rounded-xl border border-[#E6E8EC] bg-white p-5">
                <div className="min-w-[240px] flex-[1_1_260px] space-y-1.5">
                    <Label htmlFor="mv-title">Section title</Label>
                    <Input id="mv-title" value={form.title} onChange={(e) => set({ title: e.target.value })} />
                </div>
                <div className="min-w-[240px] flex-[2_1_360px] space-y-1.5">
                    <Label htmlFor="mv-desc">Section description</Label>
                    <Textarea id="mv-desc" rows={2} value={form.description} onChange={(e) => set({ description: e.target.value })} />
                </div>
            </section>

            {/* Mission & Vision */}
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {(
                    [
                        ["mission", "missionImg", "Mission"],
                        ["vision", "visionImg", "Vision"],
                    ] as const
                ).map(([field, imgField, label]) => (
                    <section key={field} className="space-y-3 rounded-xl border border-[#E6E8EC] bg-white p-5">
                        <div className="flex items-center gap-3">
                            <CompactImageField
                                label={`${label} icon`}
                                previewUrl={form[imgField].url}
                                onChange={(id, url) => set({ [imgField]: { id, url } } as Partial<Form>)}
                                size={52}
                                layout="icon"
                                removable={false}
                            />
                            <h2 className="text-lg font-bold text-[#0B2A40]">{label}</h2>
                        </div>
                        <Textarea
                            aria-label={label}
                            rows={4}
                            value={form[field]}
                            onChange={(e) => set({ [field]: e.target.value } as Partial<Form>)}
                            className="text-base leading-relaxed"
                        />
                    </section>
                ))}
            </div>

            {/* Core values */}
            <section className="rounded-xl border border-[#E6E8EC] bg-white">
                <div className="flex flex-wrap items-center gap-3 border-b border-[#EEF0F3] px-5 py-4">
                    <CompactImageField
                        label="Core values icon"
                        previewUrl={form.valuesImg.url}
                        onChange={(id, url) => set({ valuesImg: { id, url } })}
                        size={44}
                        layout="icon"
                        removable={false}
                    />
                    <div className="min-w-[200px] flex-1">
                        <h2 className="text-lg font-bold text-[#0B2A40]">Core values</h2>
                        <p className="text-[13px] text-[#5B6672]">Pick a value to edit. Drag the chips to change the order.</p>
                    </div>
                    <Button onClick={addValue} className="ml-auto bg-[#8C6A0A] text-white hover:bg-[#6B5108]">
                        <Plus className="mr-1 h-4 w-4" /> Add value
                    </Button>
                </div>

                <ul className="flex flex-wrap gap-2 border-b border-[#EEF0F3] px-5 py-4" aria-label="Core values in order">
                    {values.map((v, i) => {
                        const on = v.key === current?.key;
                        return (
                            <li
                                key={v.key}
                                draggable
                                onDragStart={() => setDragKey(v.key)}
                                onDragOver={(e) => e.preventDefault()}
                                onDrop={() => {
                                    const from = values.findIndex((x) => x.key === dragKey);
                                    if (from >= 0) move(from, i);
                                    setDragKey(null);
                                }}
                                onDragEnd={() => setDragKey(null)}
                                className={dragKey === v.key ? "opacity-50" : ""}
                            >
                                <button
                                    type="button"
                                    onClick={() => setOpenKey(v.key)}
                                    aria-pressed={on}
                                    className={`flex items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5 text-sm font-bold text-[#0B2A40] ${
                                        on ? "border-2 border-[#8C6A0A] bg-[#FBF6E6]" : "border border-[#D5D9DF] bg-white hover:bg-[#F7F8FA]"
                                    }`}
                                >
                                    <GripVertical className="h-4 w-4 cursor-grab text-[#9AA3AD]" aria-hidden />
                                    <span className="flex h-[22px] w-[22px] items-center justify-center rounded-full bg-[#0B2A40] text-xs font-extrabold text-white">
                                        {i + 1}
                                    </span>
                                    {v.name || "New value"}
                                </button>
                            </li>
                        );
                    })}
                    <li>
                        <button
                            type="button"
                            onClick={addValue}
                            className="rounded-full border-[1.5px] border-dashed border-[#D5D9DF] bg-white px-3.5 py-1.5 text-sm font-extrabold text-[#8C6A0A] hover:bg-[#FBF6E6]"
                        >
                            + Add
                        </button>
                    </li>
                </ul>

                {current ? (
                    <div className="flex flex-wrap gap-6 p-5">
                        <div className="min-w-0 flex-[1.3_1_340px] space-y-4">
                            <div className="flex flex-wrap items-end gap-3">
                                <div className="w-44 space-y-1.5">
                                    <Label>Icon</Label>
                                    <LucideIconPicker value={current.icon} onChange={(icon) => setValue(current.key, { icon })} />
                                </div>
                                <div className="min-w-[180px] flex-1 space-y-1.5">
                                    <Label htmlFor="cv-name">Name</Label>
                                    <Input
                                        id="cv-name"
                                        value={current.name}
                                        placeholder="e.g. Integrity"
                                        onChange={(e) => setValue(current.key, { name: e.target.value })}
                                        className="font-bold text-[#0B2A40]"
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <div className="flex items-baseline justify-between">
                                    <Label htmlFor="cv-text">What it means</Label>
                                    <span className="text-xs font-semibold text-[#5B6672]">{current.text.length} characters</span>
                                </div>
                                <Textarea
                                    id="cv-text"
                                    rows={5}
                                    value={current.text}
                                    onChange={(e) => setValue(current.key, { text: e.target.value })}
                                />
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <button
                                    type="button"
                                    onClick={() => removeValue(current.key)}
                                    className="flex items-center gap-1.5 text-sm font-bold text-[#B42318] hover:text-[#8A1C12]"
                                >
                                    <Trash2 className="h-4 w-4" /> Remove this value
                                </button>
                                <div className="flex gap-2">
                                    <Button variant="outline" size="sm" onClick={() => move(currentIndex, currentIndex - 1)} disabled={currentIndex <= 0}>
                                        <ChevronLeft className="mr-1 h-4 w-4" /> Move earlier
                                    </Button>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => move(currentIndex, currentIndex + 1)}
                                        disabled={currentIndex >= values.length - 1}
                                    >
                                        Move later <ChevronRight className="ml-1 h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        </div>
                        <div className="min-w-0 flex-[1_1_260px]">
                            <div className="mb-2 text-xs font-extrabold tracking-wide text-[#5B6672]">ON THE PUBLIC PAGE</div>
                            <div className="flex gap-3.5 rounded-xl border border-[#E6E8EC] bg-[#FAFBFC] p-4">
                                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-xl bg-[#FBF6E6] text-[#8C6A0A]">
                                    {createElement(iconFor(current.icon), { className: "h-5 w-5" })}
                                </span>
                                <span className="min-w-0">
                                    <strong className="block text-base text-[#0B2A40]">{current.name || "Value name"}</strong>
                                    <span className="mt-1.5 block whitespace-pre-line text-sm leading-relaxed text-[#3D4752]">
                                        {current.text || "What it means…"}
                                    </span>
                                </span>
                            </div>
                        </div>
                    </div>
                ) : (
                    <p className="p-8 text-center text-[#5B6672]">No core values yet. Press Add value to start.</p>
                )}
            </section>

            {/* Save bar */}
            <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E8EC] bg-white px-5 py-3 shadow-[0_-4px_16px_rgba(11,42,64,.06)]">
                <span className="text-sm">
                    {changes.length ? (
                        <>
                            <strong>
                                {changes.length} unsaved change{changes.length > 1 ? "s" : ""}
                            </strong>{" "}
                            <span className="text-[#5B6672]">· {changes.join(", ")}</span>
                        </>
                    ) : (
                        <span className="text-[#5B6672]">All changes saved</span>
                    )}
                </span>
                <span className="flex gap-2">
                    <Button variant="outline" onClick={() => setForm(saved)} disabled={!changes.length || saving}>
                        Discard
                    </Button>
                    <Button onClick={save} disabled={!changes.length || saving} className="bg-[#8C6A0A] text-white hover:bg-[#6B5108]">
                        {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                        Save
                    </Button>
                </span>
            </div>
        </div>
    );
}
