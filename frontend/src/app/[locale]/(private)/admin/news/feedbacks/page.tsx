import { redirect } from "next/navigation";

// Feedback is now opened per article, from the Feedback button on each news card.
export default async function NewsFeedbacksIndex({ params }: { params: Promise<{ locale: string }> }) {
    const { locale } = await params;
    redirect(`/${locale}/admin/news`);
}
