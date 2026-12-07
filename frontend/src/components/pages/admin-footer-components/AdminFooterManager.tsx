"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { useCreateFooterMutation, useGetFootersQuery, useUpdateFooterMutation } from "@/redux/api/footerApi";
import { useGetSocialMediasQuery } from "@/redux/api/socialMediaApi";
import { useUploadAttachmentsMutation } from "@/redux/api/attachementApi";
import { getImageUrl } from "@/utils/fileUrl";
import { getIconComponent } from "@/components/public-layout/footer";
import {
    Field,
    OutlineButton,
    PrimaryButton,
    inputClass,
    panelClass,
    pickFiles,
} from "@/components/pages/home-page-components/admin/adminUi";
import FooterSocialMedia from "../contact-page-components/FooterSocialMedia";

type Link = { key: string; label: string; url: string };
type Column = { key: string; footer_section_id?: string; name: string; links: Link[] };
type FooterDraft = { title: string; text: string; attachment_id: string; logoUrl: string; columns: Column[] };

// The public footer shows exactly three link columns.
const COLUMN_COUNT = 3;
const DEFAULT_LOGO = "/logo-only.png";
const defaultCopyright = () => `© ${new Date().getFullYear()} Ministry of Mines – Ethiopia. All rights reserved.`;

let seq = 0;
const k = () => `k${++seq}`;

const signature = (d: FooterDraft) =>
    JSON.stringify([d.title, d.text, d.attachment_id, d.columns.map((c) => [c.name, c.links.map((l) => [l.label, l.url])])]);

export default function AdminFooterManager() {
    const { data: footers, isLoading } = useGetFootersQuery();
    const { data: socials = [] } = useGetSocialMediasQuery();
    const [createFooter, { isLoading: isCreating }] = useCreateFooterMutation();
    const [updateFooter, { isLoading: isUpdating }] = useUpdateFooterMutation();
    const [uploadAttachments, { isLoading: isUploading }] = useUploadAttachmentsMutation();

    const existing = footers?.[0] ?? null;

    const saved = useMemo<FooterDraft>(() => {
        const f: any = existing;
        const columns: Column[] = (f?.sections ?? []).slice(0, COLUMN_COUNT).map((s: any, i: number) => ({
            key: s.footer_section_id || `col-${i}`,
            footer_section_id: s.footer_section_id,
            name: s.section_name || "",
            links: (s.links ?? []).map((l: any, j: number) => ({ key: `${i}-${j}`, label: l.label || "", url: l.url || "" })),
        }));
        while (columns.length < COLUMN_COUNT) {
            columns.push({ key: `new-${columns.length}`, name: `Column ${columns.length + 1}`, links: [] });
        }
        return {
            title: f?.title || "Ministry of Mines",
            text: f?.text || defaultCopyright(),
            attachment_id: f?.attachment_id || "",
            logoUrl: f?.attachment?.file_path ? getImageUrl(f.attachment, "large") : DEFAULT_LOGO,
            columns,
        };
    }, [existing]);

    const [draft, setDraft] = useState<FooterDraft>(saved);
    const [socialOpen, setSocialOpen] = useState(false);
    useEffect(() => setDraft(saved), [saved]);

    const dirty = signature(draft) !== signature(saved);
    const set = (p: Partial<FooterDraft>) => setDraft((d) => ({ ...d, ...p }));
    const setColumn = (key: string, fn: (c: Column) => Column) =>
        setDraft((d) => ({ ...d, columns: d.columns.map((c) => (c.key === key ? fn(c) : c)) }));

    const replaceLogo = async () => {
        const [file] = await pickFiles("image/*");
        if (!file) return;
        try {
            const res = await uploadAttachments({ files: [file] }).unwrap();
            const a = res.attachments?.[0];
            if (!a) throw new Error("No attachment returned");
            set({ attachment_id: a.attachment_id, logoUrl: URL.createObjectURL(file) });
        } catch (e) {
            console.error(e);
            toast.error("Could not upload the logo");
        }
    };

    const save = async () => {
        if (!draft.title.trim()) {
            toast.error("The footer needs a name");
            return;
        }
        const data = {
            title: draft.title.trim(),
            text: draft.text,
            ...(existing?.content ? { content: existing.content } : {}),
            ...(draft.attachment_id ? { attachment_id: draft.attachment_id } : {}),
            sections: draft.columns.map((c) => ({
                ...(c.footer_section_id ? { footer_section_id: c.footer_section_id } : {}),
                section_name: c.name.trim() || "Links",
                links: c.links
                    .filter((l) => l.label.trim() || l.url.trim())
                    .map((l) => ({ label: l.label.trim(), url: l.url.trim() || "#" })),
            })),
        };
        try {
            if (existing) await updateFooter({ id: existing.footer_id, data }).unwrap();
            else await createFooter(data).unwrap();
            toast.success("Footer saved");
        } catch (e) {
            console.error(e);
            toast.error("Could not save the footer");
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
        <div className="flex flex-col gap-5 text-[#0B2A40]">
            {/* ---------- header ---------- */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Footer</h1>
                    <p className="mt-1 text-sm text-[#55606B]">Shown at the bottom of every public page.</p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                    {dirty && <span className="text-[13px] text-[#9A5B00]">Unsaved changes</span>}
                    {dirty && <OutlineButton onClick={() => setDraft(saved)}>Discard</OutlineButton>}
                    <PrimaryButton onClick={save} loading={isUpdating || isCreating} disabled={!dirty}>
                        Save changes
                    </PrimaryButton>
                </div>
            </div>

            {/* ---------- live preview ---------- */}
            <section className={cn(panelClass, "overflow-hidden")}>
                <div className="border-b border-[#E6E8EC] px-5 py-3 text-xs uppercase tracking-[.08em] text-[#6B7480]">
                    Live preview · as on the site
                </div>
                <div className="bg-[#1F2937] text-[#D1D5DB]">
                    <div className="grid grid-cols-2 gap-8 px-6 py-8 md:grid-cols-4">
                        <div className="col-span-2 flex flex-col items-center gap-2 justify-self-start md:col-span-1">
                            <img src={draft.logoUrl} alt="Logo" className="h-[88px] w-[88px] object-contain" />
                            <span className="text-center text-base font-semibold text-[#B88F14]">{draft.title}</span>
                        </div>
                        {draft.columns.map((c) => (
                            <div key={c.key} className="min-w-0">
                                <div className="mb-3 text-base font-semibold text-white">{c.name}</div>
                                <ul className="space-y-1.5 text-sm">
                                    {c.links.map((l) => (
                                        <li key={l.key} className="truncate">
                                            {l.label || <span className="italic opacity-60">Untitled link</span>}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                    <div className="flex flex-col items-center justify-between gap-3 border-t border-white/10 px-6 py-4 text-sm md:flex-row">
                        <div className="flex gap-4">
                            {socials.map((s) => {
                                const Icon = getIconComponent(s.icon || "");
                                return <Icon key={s.social_media_id} className="h-5 w-5" aria-label={s.platform_name} />;
                            })}
                        </div>
                        <p className="text-center opacity-80">{draft.text}</p>
                    </div>
                </div>
            </section>

            <div className="flex flex-col gap-5">
                {/* ---------- brand ---------- */}
                <section className={cn(panelClass, "grid gap-x-8 gap-y-4 p-5 sm:p-6 lg:grid-cols-2")}>
                    <div className="flex flex-col gap-4">
                    <h2 className="text-base font-semibold">Brand</h2>
                    <div className="flex items-center gap-4">
                        <span className="flex h-[72px] w-[72px] flex-none items-center justify-center rounded-xl bg-[#1F2937]">
                            <img src={draft.logoUrl} alt="" className="h-14 w-14 object-contain" />
                        </span>
                        <div className="flex flex-col gap-1.5">
                            <OutlineButton className="h-10 text-[13px]" onClick={replaceLogo} loading={isUploading}>
                                <Upload className="h-3.5 w-3.5" /> Replace logo
                            </OutlineButton>
                            <span className="text-xs text-[#6B7480]">PNG with a transparent background</span>
                        </div>
                    </div>
                    <Field label="Name under the logo">
                        <input className={inputClass} value={draft.title} onChange={(e) => set({ title: e.target.value })} />
                    </Field>
                    <Field label="Copyright line">
                        <input className={inputClass} value={draft.text} onChange={(e) => set({ text: e.target.value })} />
                    </Field>
                    </div>
                    <div className="flex flex-col gap-2 lg:pt-10">
                        <div className="flex items-center justify-between">
                            <span className="text-[13px] font-semibold">Social links · {socials.length}</span>
                            <button
                                type="button"
                                onClick={() => setSocialOpen(true)}
                                className="text-[13px] font-medium text-[#8C6A0A] hover:text-[#6B5108]"
                            >
                                Edit
                            </button>
                        </div>
                        {socials.length ? (
                            <ul className="flex flex-col divide-y divide-[#EEF0F3] rounded-[10px] border border-[#E6E8EC]">
                                {socials.map((s) => {
                                    const Icon = getIconComponent(s.icon || "");
                                    return (
                                        <li key={s.social_media_id} className="flex items-center gap-2.5 px-3 py-2 text-[13px]">
                                            <Icon className="h-4 w-4 flex-none text-[#55606B]" />
                                            <span className="font-medium">{s.platform_name}</span>
                                            <span className="truncate text-[#6B7480]">{s.url}</span>
                                        </li>
                                    );
                                })}
                            </ul>
                        ) : (
                            <p className="text-xs text-[#6B7480]">No social links yet.</p>
                        )}
                    </div>
                </section>

                {/* ---------- link columns ---------- */}
                <section className={cn(panelClass, "flex min-w-0 flex-col gap-4 p-5 sm:p-6")}>
                    <div>
                        <h2 className="text-base font-semibold">Link columns</h2>
                        <p className="mt-1 text-[13px] text-[#6B7480]">
                            The footer has three columns. Start a link with / for a page on this site.
                        </p>
                    </div>
                    <div className="grid gap-4 md:grid-cols-3">
                        {draft.columns.map((c) => (
                            <div key={c.key} className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-[#E6E8EC] p-3.5">
                                <input
                                    aria-label="Column name"
                                    className={cn(inputClass, "h-10 font-semibold")}
                                    value={c.name}
                                    onChange={(e) => setColumn(c.key, (x) => ({ ...x, name: e.target.value }))}
                                />
                                <ul className="flex flex-col gap-2">
                                    {c.links.map((l) => (
                                        <li key={l.key} className="flex items-start gap-1.5 rounded-[10px] bg-[#F6F7F9] p-2">
                                            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                                <input
                                                    aria-label="Link label"
                                                    placeholder="Label"
                                                    className={cn(inputClass, "h-9")}
                                                    value={l.label}
                                                    onChange={(e) =>
                                                        setColumn(c.key, (x) => ({
                                                            ...x,
                                                            links: x.links.map((y) => (y.key === l.key ? { ...y, label: e.target.value } : y)),
                                                        }))
                                                    }
                                                />
                                                <input
                                                    aria-label="Link address"
                                                    placeholder="/page or https://…"
                                                    className={cn(inputClass, "h-9 text-[13px] text-[#55606B]")}
                                                    value={l.url}
                                                    onChange={(e) =>
                                                        setColumn(c.key, (x) => ({
                                                            ...x,
                                                            links: x.links.map((y) => (y.key === l.key ? { ...y, url: e.target.value } : y)),
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                aria-label={`Remove ${l.label || "link"}`}
                                                onClick={() =>
                                                    setColumn(c.key, (x) => ({ ...x, links: x.links.filter((y) => y.key !== l.key) }))
                                                }
                                                className="flex h-9 w-9 flex-none items-center justify-center rounded-md text-[#9AA3AD] hover:bg-[#FEF3F2] hover:text-[#B42318]"
                                            >
                                                <X className="h-4 w-4" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                                <button
                                    type="button"
                                    onClick={() =>
                                        setColumn(c.key, (x) => ({ ...x, links: [...x.links, { key: k(), label: "", url: "" }] }))
                                    }
                                    className="flex h-10 items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[#C9B676] bg-[#FFFDF6] text-[13px] font-semibold text-[#7A5C08] hover:bg-[#FBF6E6]"
                                >
                                    <Plus className="h-3.5 w-3.5" /> Add link
                                </button>
                            </div>
                        ))}
                    </div>
                </section>
            </div>

            <Dialog open={socialOpen} onOpenChange={setSocialOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
                    <DialogHeader>
                        <DialogTitle>Social links</DialogTitle>
                        <DialogDescription>Icons shown in the footer. Saved separately from the rest of the footer.</DialogDescription>
                    </DialogHeader>
                    <FooterSocialMedia />
                </DialogContent>
            </Dialog>
        </div>
    );
}
