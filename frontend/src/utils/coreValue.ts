import type { CoreValue } from "@/redux/types/strategy";

/**
 * Returns a core value's name and description.
 *
 * Values saved by the old admin form kept both in one string, "Name:\nDescription",
 * copied into title and content. Newer ones keep the name in title and the
 * description in content. This reads either.
 */
export function parseCoreValue(v: Pick<CoreValue, "title" | "content">): { name: string; text: string } {
    const title = (v.title ?? "").trim();
    const content = (v.content ?? "").trim();

    const combined = !content || content === title || title.includes("\n");
    if (!combined) return { name: title, text: content };

    const source = title || content;
    const m = source.match(/^\s*([^:\n]{1,80}?)\s*:\s*([\s\S]*)$/);
    if (m) return { name: m[1].trim(), text: m[2].trim() };
    return { name: source, text: "" };
}
