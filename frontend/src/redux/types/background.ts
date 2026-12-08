import type { AttachmentLike } from "@/utils/fileUrl";

export interface BackgroundAttachment {
    background_attachment_id: string;
    background_id: string;
    attachment_id: string;
    attachment?: AttachmentLike | null;
    created_at: string;
}

export interface Background {
    background_id: string;
    title: string;
    description?: string;
    icon: string;
    content: string;
    created_at?: string;
    updated_at?: string;
    attachments?: BackgroundAttachment[];
}