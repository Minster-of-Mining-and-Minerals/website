"use client";

import React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AdminHeroManager from "@/components/pages/home-page-components/admin/AdminHeroManager";
import AdminCardManager from "@/components/pages/home-page-components/admin/AdminCardManager";
import AdminPartnerManager from "@/components/pages/home-page-components/admin/AdminPartnerManager";

const triggerClass =
    "h-9 rounded-lg px-4 text-sm font-normal text-[#3A4652] shadow-none data-[state=active]:bg-[#8C6A0A] data-[state=active]:font-semibold data-[state=active]:text-white data-[state=active]:shadow-none";

// Inactive tabs stay mounted (hidden) so unsaved edits survive a tab switch.
const contentClass = "mt-0 data-[state=inactive]:hidden";

const HeroSectionManagement = () => {
    return (
        <Tabs defaultValue="hero" className="w-full gap-5 text-[#0B2A40]">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold">Home page</h1>
                    <p className="mt-1 text-sm text-[#55606B]">What visitors see first on mom.gov.et</p>
                </div>
                <TabsList
                    aria-label="Home page sections"
                    className="h-auto gap-1 rounded-xl border border-[#E6E8EC] bg-white p-1"
                >
                    <TabsTrigger value="hero" className={triggerClass}>
                        Hero slider
                    </TabsTrigger>
                    <TabsTrigger value="card" className={triggerClass}>
                        Feature card
                    </TabsTrigger>
                    <TabsTrigger value="partners" className={triggerClass}>
                        Partners
                    </TabsTrigger>
                </TabsList>
            </div>

            <TabsContent value="hero" forceMount className={contentClass}>
                <AdminHeroManager />
            </TabsContent>
            <TabsContent value="card" forceMount className={contentClass}>
                <AdminCardManager />
            </TabsContent>
            <TabsContent value="partners" forceMount className={contentClass}>
                <AdminPartnerManager />
            </TabsContent>
        </Tabs>
    );
};

export default HeroSectionManagement;
