"use client";

import { useMemo, useRef, useState } from "react";
import { Loader2, Plus, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { ImageUploadField, UploadedFileInfo } from "@/components/common/ImageUploadField";
import {
    useGetLeadershipsQuery,
    useCreateLeadershipMutation,
    useUpdateLeadershipMutation,
    useDeleteLeadershipMutation,
} from "@/redux/api/leadershipApi";
import type { Leadership } from "@/redux/types/leadership";
import { getImageUrl } from "@/utils/fileUrl";

/** Id used for the one person being added and not yet saved. */
const NEW_ID = "__new__";

type Person = {
    id: string;
    parentId: string | null;
    level: number;
    name: string;
    title: string;
    description: string;
    header?: string;
    attachmentId?: string;
    photo?: string;
    isNew?: boolean;
};

type Draft = Pick<Person, "name" | "title" | "description" | "parentId" | "attachmentId">;

const initials = (name: string) =>
    name
        .replace(/^HE\.?\s*/i, "")
        .replace(/^(Engineer|Eng\.|Dr\.?)\s*/i, "")
        .split(/\s+/)
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .slice(0, 2)
        .toUpperCase();

const toPerson = (l: Leadership): Person => {
    const attachment = l.attachments?.attachment;
    return {
        id: l.leadership_id,
        parentId: l.parent_id ?? null,
        level: l.level,
        name: l.name,
        title: l.title,
        description: l.description ?? "",
        header: l.header,
        attachmentId: l.attachments?.attachment_id ?? undefined,
        photo: attachment?.file_path ? getImageUrl(attachment, "thumb") : undefined,
    };
};

const draftOf = (p: Person): Draft => ({
    name: p.name,
    title: p.title,
    description: p.description,
    parentId: p.parentId,
    attachmentId: p.attachmentId,
});

export default function AdminLeadership() {
    const { data, isLoading, isError } = useGetLeadershipsQuery();
    const [createLeadership, { isLoading: isCreating }] = useCreateLeadershipMutation();
    const [updateLeadership, { isLoading: isUpdating }] = useUpdateLeadershipMutation();
    const [deleteLeadership, { isLoading: isDeleting }] = useDeleteLeadershipMutation();

    // The person being added, if any (only one at a time).
    const [newPerson, setNewPerson] = useState<Person | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [draft, setDraft] = useState<Draft | null>(null);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const editRef = useRef<HTMLElement>(null);

    // On narrow screens the form sits under the chart: bring it into view.
    const showForm = () => {
        if (typeof window !== "undefined" && window.innerWidth < 1024) {
            setTimeout(() => editRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
        }
    };

    // Saved people, oldest first, plus the unsaved new one.
    const people = useMemo(() => {
        const saved = [...(data ?? [])]
            .sort((a, b) => a.created_at.localeCompare(b.created_at))
            .map(toPerson);
        return newPerson ? [...saved, newPerson] : saved;
    }, [data, newPerson]);

    const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
    const childrenOf = (id: string | null) => people.filter((p) => p.parentId === id);
    const roots = people.filter((p) => !p.parentId || !byId.has(p.parentId));

    // Default to the top person once data is in.
    const currentId = selectedId && byId.has(selectedId) ? selectedId : roots[0]?.id ?? null;
    const selected = currentId ? byId.get(currentId) ?? null : null;
    const form: Draft | null = selected ? draft ?? draftOf(selected) : null;

    const descendantsOf = (id: string): Set<string> => {
        const out = new Set<string>();
        const walk = (pid: string) =>
            childrenOf(pid).forEach((c) => {
                out.add(c.id);
                walk(c.id);
            });
        walk(id);
        return out;
    };

    const select = (id: string) => {
        if (id === currentId) return;
        if (newPerson && id !== NEW_ID) setNewPerson(null); // leaving an unsaved new person drops it
        setSelectedId(id);
        setDraft(null);
        showForm();
    };

    const addUnder = (parent: Person | null) => {
        const person: Person = {
            id: NEW_ID,
            parentId: parent?.id ?? null,
            level: parent ? parent.level + 1 : 1,
            name: "",
            title: "",
            description: "",
            header: parent?.header ?? "Ministry of Mines",
            isNew: true,
        };
        setNewPerson(person);
        setSelectedId(NEW_ID);
        setDraft(draftOf(person));
        showForm();
    };

    const change = (fields: Partial<Draft>) => {
        if (!form) return;
        setDraft({ ...form, ...fields });
    };

    const dirty =
        !!selected &&
        !!form &&
        (selected.isNew ||
            form.name !== selected.name ||
            form.title !== selected.title ||
            form.description !== selected.description ||
            form.parentId !== selected.parentId ||
            form.attachmentId !== selected.attachmentId);

    // Levels start at 1 for the top person (the backend requires level >= 1).
    const levelFor = (parentId: string | null) => (parentId ? (byId.get(parentId)?.level ?? 1) + 1 : 1);

    const save = async () => {
        if (!selected || !form) return;
        if (!form.name.trim() || !form.title.trim()) {
            toast.error("Name and title are required.");
            return;
        }
        const body = {
            name: form.name.trim(),
            title: form.title.trim(),
            description: form.description,
            parent_id: form.parentId,
            level: levelFor(form.parentId),
            header: selected.header || "Ministry of Mines",
            attachments: form.attachmentId ? [{ attachment_id: form.attachmentId }] : [],
        };
        try {
            if (selected.isNew) {
                const created = await createLeadership(body).unwrap();
                setNewPerson(null);
                setSelectedId(created.leadership_id);
                toast.success(`${body.name} added`);
            } else {
                await updateLeadership({ id: selected.id, data: body }).unwrap();
                toast.success("Changes saved");
            }
            setDraft(null);
        } catch {
            toast.error("Could not save. Please try again.");
        }
    };

    const discard = () => {
        if (selected?.isNew) {
            setNewPerson(null);
            setSelectedId(selected.parentId);
        }
        setDraft(null);
    };

    // The photo field uploads and deletes files right away, so store the
    // change on a saved person immediately to keep the record pointing at a real file.
    const changePhoto = async (_ids: string[], files?: UploadedFileInfo[]) => {
        const attachmentId = files?.[0]?.attachment_id;
        change({ attachmentId });
        if (!selected || selected.isNew) return;
        try {
            await updateLeadership({
                id: selected.id,
                data: { attachments: attachmentId ? [{ attachment_id: attachmentId }] : [] },
            }).unwrap();
        } catch {
            toast.error("Photo changed but could not be saved to this person.");
        }
    };

    const remove = async () => {
        if (!selected) return;
        if (selected.isNew) {
            discard();
            setConfirmDelete(false);
            return;
        }
        try {
            await deleteLeadership(selected.id).unwrap();
            toast.success(`${selected.name} removed`);
            setSelectedId(selected.parentId);
            setDraft(null);
        } catch {
            toast.error("Could not delete. Please try again.");
        }
        setConfirmDelete(false);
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
                Could not load the leadership list. Refresh the page to try again.
            </div>
        );
    }

    const hasChildren = selected ? childrenOf(selected.id).length > 0 : false;
    const blocked = selected ? descendantsOf(selected.id) : new Set<string>();
    const parentOptions = people.filter((p) => !p.isNew && p.id !== selected?.id && !blocked.has(p.id));
    const saving = isCreating || isUpdating;

    return (
        <div className="flex flex-wrap items-start gap-5">
            {/* Chart: looks like the public page, and is how you pick a person */}
            <section
                aria-label="Leadership chart"
                className="min-w-0 flex-[1.3_1_460px] overflow-hidden rounded-xl border border-[#E6E8EC] bg-white"
            >
                <div className="border-b border-[#EEF0F3] px-5 py-4">
                    <h2 className="text-lg font-bold text-[#0B2A40]">Leadership</h2>
                    <p className="mt-1 text-sm text-[#5B6672]">
                        Looks like the public page. Click a person to edit;{" "}
                        <strong className="text-[#8C6A0A]">+</strong> under a card adds someone who reports to them.
                    </p>
                </div>
                <div className="overflow-x-auto bg-[#FAFBFC] px-3 py-8">
                    {roots.length === 0 ? (
                        <div className="flex flex-col items-center gap-3 py-10 text-center">
                            <Users className="h-10 w-10 text-[#9AA3AD]" aria-hidden />
                            <p className="text-[#5B6672]">No one is listed yet.</p>
                            <Button
                                onClick={() => addUnder(null)}
                                className="bg-[#8C6A0A] text-white hover:bg-[#6B5108]"
                            >
                                <Plus className="mr-1 h-4 w-4" /> Add the Minister
                            </Button>
                        </div>
                    ) : (
                        <div className="mx-auto flex w-max min-w-full justify-center gap-6">
                            {roots.map((r) => (
                                <ChartNode
                                    key={r.id}
                                    person={r}
                                    childrenOf={childrenOf}
                                    selectedId={currentId}
                                    onSelect={select}
                                    onAdd={addUnder}
                                    canAdd={!newPerson}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Edit panel */}
            {selected && form && (
                <section
                    ref={editRef}
                    aria-label="Edit person"
                    className="min-w-0 flex-[1_1_300px] rounded-xl border border-[#E6E8EC] bg-white"
                >
                    <div className="flex items-center justify-between border-b border-[#EEF0F3] px-5 py-3">
                        <span className="text-xs font-bold uppercase tracking-wide text-[#5B6672]">
                            {selected.isNew ? "New person" : "Editing"}
                        </span>
                        {dirty && !selected.isNew && (
                            <span className="rounded-full bg-[#FDF1DC] px-2 py-0.5 text-xs font-bold text-[#7A3E00]">
                                Unsaved changes
                            </span>
                        )}
                    </div>
                    <div className="space-y-4 p-5">
                        <ImageUploadField
                            key={selected.id}
                            id={`leader-photo-${selected.id}`}
                            label="Photo"
                            value={form.attachmentId ? [form.attachmentId] : []}
                            onChange={changePhoto}
                            category="profile"
                            className="md:col-span-1"
                            fieldClass="p-3"
                        />
                        <div className="space-y-1.5">
                            <Label htmlFor="leader-name">Name</Label>
                            <Input
                                id="leader-name"
                                value={form.name}
                                placeholder="e.g. HE. Full Name"
                                onChange={(e) => change({ name: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="leader-title">Title</Label>
                            <Input
                                id="leader-title"
                                value={form.title}
                                placeholder="e.g. State Minister"
                                onChange={(e) => change({ title: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Reports to</Label>
                            {selected.parentId === null ? (
                                <p className="rounded-md border border-[#E6E8EC] bg-[#F7F8FA] px-3 py-2 text-sm text-[#5B6672]">
                                    Nobody, top of the chart
                                </p>
                            ) : (
                                <Select
                                    value={form.parentId ?? undefined}
                                    onValueChange={(v) => change({ parentId: v })}
                                >
                                    <SelectTrigger className="w-full min-w-0 overflow-hidden [&>span]:truncate">
                                        <SelectValue placeholder="Choose a person" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {parentOptions.map((p) => (
                                            <SelectItem key={p.id} value={p.id}>
                                                {p.name} · {p.title}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="leader-desc">Description</Label>
                            <Textarea
                                id="leader-desc"
                                value={form.description}
                                rows={4}
                                onChange={(e) => change({ description: e.target.value })}
                            />
                        </div>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-[#EEF0F3] px-5 py-3">
                        <Button
                            variant="ghost"
                            className="px-0 text-[#B42318] hover:bg-transparent hover:text-[#8A1C12]"
                            onClick={() => (selected.isNew ? discard() : setConfirmDelete(true))}
                        >
                            {selected.isNew ? "Cancel" : "Delete"}
                        </Button>
                        <div className="flex gap-2">
                            {dirty && !selected.isNew && (
                                <Button variant="outline" onClick={discard} disabled={saving}>
                                    Discard
                                </Button>
                            )}
                            <Button
                                onClick={save}
                                disabled={!dirty || saving}
                                className="bg-[#8C6A0A] text-white hover:bg-[#6B5108]"
                            >
                                {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                                {selected.isNew ? "Add person" : "Save"}
                            </Button>
                        </div>
                    </div>
                </section>
            )}

            <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>
                            {hasChildren ? "Can't delete yet" : `Delete ${selected?.name}?`}
                        </DialogTitle>
                        <DialogDescription>
                            {hasChildren
                                ? "Other people report to this person. Move them under someone else (Reports to) or delete them first."
                                : "They will be removed from the public About page."}
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setConfirmDelete(false)}>
                            {hasChildren ? "OK" : "Cancel"}
                        </Button>
                        {!hasChildren && (
                            <Button variant="destructive" onClick={remove} disabled={isDeleting}>
                                {isDeleting && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                                Delete
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

/* One person in the chart, with the people under them. */
function ChartNode({
    person,
    childrenOf,
    selectedId,
    onSelect,
    onAdd,
    canAdd,
}: {
    person: Person;
    childrenOf: (id: string) => Person[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    onAdd: (parent: Person) => void;
    canAdd: boolean;
}) {
    const kids = childrenOf(person.id);
    const on = person.id === selectedId;
    const top = !person.parentId;
    const size = top ? "h-16 w-16 text-xl" : "h-12 w-12 text-base";
    const width = top ? "w-[200px] sm:w-[220px]" : "w-[150px] sm:w-[170px]";

    return (
        <div className="flex flex-col items-center">
            <button
                type="button"
                onClick={() => onSelect(person.id)}
                aria-pressed={on}
                className={`${width} rounded-xl px-2.5 pb-5 pt-3.5 text-center transition ${
                    on
                        ? "border-2 border-[#8C6A0A] bg-[#FFFDF6] shadow-[0_4px_14px_rgba(140,106,10,.15)]"
                        : person.isNew
                          ? "border-[1.5px] border-dashed border-[#C9A227] bg-white"
                          : "border border-[#E6E8EC] bg-white hover:border-[#D5D9DF]"
                }`}
            >
                {person.photo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                        src={person.photo}
                        alt=""
                        className={`${size} mx-auto mb-2 rounded-full object-cover`}
                    />
                ) : (
                    <span
                        className={`${size} mx-auto mb-2 flex items-center justify-center rounded-full bg-[#FBF6E6] font-extrabold text-[#6B5108]`}
                    >
                        {person.isNew ? <Plus className="h-5 w-5" /> : initials(person.name)}
                    </span>
                )}
                <span className="block text-sm font-extrabold text-[#0B2A40]">
                    {person.name || "New person"}
                </span>
                <span className="block text-[13px] text-[#5B6672]">{person.title || "Title"}</span>
            </button>

            {!person.isNew && canAdd && (
                <button
                    type="button"
                    onClick={() => onAdd(person)}
                    aria-label={`Add someone under ${person.name}`}
                    title={`Add someone under ${person.name}`}
                    className="relative -mt-3.5 flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-[#C9A227] bg-white text-[#8C6A0A] hover:bg-[#FBF6E6]"
                >
                    <Plus className="h-4 w-4" strokeWidth={2.6} />
                </button>
            )}

            {kids.length > 0 && (
                <>
                    <div aria-hidden className="h-[18px] w-0.5 bg-[#D5D9DF]" />
                    <div className="flex justify-center">
                        {kids.map((k, i) => (
                            <div key={k.id} className="flex flex-col items-center">
                                <div aria-hidden className="flex w-full">
                                    <div className={`h-[18px] flex-1 ${i > 0 ? "border-t-2 border-[#D5D9DF]" : ""}`} />
                                    <div className="h-[18px] w-0.5 bg-[#D5D9DF]" />
                                    <div
                                        className={`h-[18px] flex-1 ${i < kids.length - 1 ? "border-t-2 border-[#D5D9DF]" : ""}`}
                                    />
                                </div>
                                <div className="px-2">
                                    <ChartNode
                                        person={k}
                                        childrenOf={childrenOf}
                                        selectedId={selectedId}
                                        onSelect={onSelect}
                                        onAdd={onAdd}
                                        canAdd={canAdd}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
