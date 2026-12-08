"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Link } from "@/i18n/navigation";
import AdminLeadership from "@/components/pages/about-page-components/AdminLeadership";
import AdminBackground from "@/components/pages/about-page-components/AdminBackground";
import AdminMissionVision from "@/components/pages/about-page-components/AdminMissionVision";

const SECTIONS = [
    { id: "background", label: "Background", meta: "Intro, text and images" },
    { id: "leadership", label: "Leadership", meta: "People and who reports to whom" },
    { id: "values", label: "Mission & values", meta: "Mission, vision, core values" },
] as const;

type SectionId = (typeof SECTIONS)[number]["id"];

export default function AboutAdminPage() {
    const [section, setSection] = useState<SectionId>("leadership");

    return (
        <div className="mx-auto max-w-[1280px] space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold text-[#0B2A40]">About page</h1>
                    <p className="mt-1 text-[15px] text-[#5B6672]">What visitors see on the public About page.</p>
                </div>
                <Link
                    href="/about"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg border border-[#D5D9DF] bg-white px-3.5 py-2.5 text-sm font-bold text-[#8C6A0A] hover:text-[#6B5108]"
                >
                    View public page <ExternalLink className="h-4 w-4" aria-hidden />
                </Link>
            </div>

            <div className="flex flex-wrap items-start gap-6">
                <nav
                    aria-label="About page sections"
                    className="w-full rounded-xl border border-[#E6E8EC] bg-white p-2 lg:w-60 lg:flex-none"
                >
                    <ul className="flex gap-1 overflow-x-auto lg:flex-col">
                        {SECTIONS.map((s) => {
                            const on = s.id === section;
                            return (
                                <li key={s.id} className="flex-1 lg:flex-none">
                                    <button
                                        type="button"
                                        onClick={() => setSection(s.id)}
                                        aria-current={on ? "page" : undefined}
                                        className={`block w-full whitespace-nowrap rounded-lg px-3.5 py-3 text-left transition lg:whitespace-normal ${
                                            on
                                                ? "bg-[#FBF6E6] text-[#6B5108] shadow-[inset_3px_0_0_#8C6A0A]"
                                                : "text-[#1F2933] hover:bg-[#F7F8FA]"
                                        }`}
                                    >
                                        <span className="block text-[15px] font-bold">{s.label}</span>
                                        <span className="mt-0.5 hidden text-[13px] text-[#5B6672] lg:block">{s.meta}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <div className="min-w-0 flex-[999_1_560px]">
                    {section === "background" && <AdminBackground />}
                    {section === "leadership" && <AdminLeadership />}
                    {section === "values" && <AdminMissionVision />}
                </div>
            </div>
        </div>
    );
}
