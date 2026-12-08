
import type { AttachmentLike } from "@/utils/fileUrl";

export interface CreateLeadershipPayload {
    header?: string;
    parent_id?: string | null;
    name: string;
    title: string;
    description?: string;
    level?: number;
    attachments?: { attachment_id: string }[];
}

export interface UpdateLeadershipPayload {
    header?: string;
    parent_id?: string | null;
    name?: string;
    title?: string;
    description?: string;
    level?: number;
    attachments?: { attachment_id: string }[];
}

// Leadership type
export interface Leadership {
    leadership_id: string;
    header: string;
    parent_id?: string | null;
    name: string;
    title: string;
    description?: string;
    level: number;
    is_active: boolean;
    /** One photo per person (a single record, despite the name). */
    attachments?: { attachment_id: string; attachment?: AttachmentLike | null } | null;
    created_at: string;
    updated_at: string;
    deleted_at?: string | null;
}
