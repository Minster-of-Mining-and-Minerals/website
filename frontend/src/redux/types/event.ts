// ===========================
// EVENT TYPES
// ===========================

import { EventCategoryLink } from "./eventCategory";

export interface EventAttachmentLink {
  attachment_id: string;
  attachment?: any;
  /** The image shown on event cards. */
  is_cover?: boolean;
  sort_order?: number;
}

/** Event media as sent when saving: in order, with at most one cover. */
export type EventAttachmentInput = string | { attachment_id: string; is_cover?: boolean };

export interface Event {
  event_id: string;
  title: string;
  description?: string;
  content?: any;

  start_time: string;
  end_time: string;

  location?: string;
  virtual_link?: string;

  organizer: string;

  status:
    | "draft"
    | "scheduled"
    | "published"
    | "ongoing"
    | "completed"
    | "archived"
    | "cancelled";

  computed_status?: string;

  publish_start?: string;
  publish_end?: string;
  published_at?: string;

  approved_by?: string;
  approved_at?: string;

  created_at: string;
  updated_at: string;
  deleted_at?: string;

  attachments?: EventAttachmentLink[];
  /** Single category association */
  event_category_id?: string;
  category?: any;
}


// ===========================
// PAYLOADS
// ===========================

export interface CreateEventPayload {
  title: string;
  description?: string;

  start_time: string;
  end_time: string;

  location?: string;
  virtual_link?: string;

  organizer: string;
  content?: any;

  attachments?: EventAttachmentInput[];
  event_category_id?: string;  // event_category_id from standalone table

  publish_start?: string;
  publish_end?: string;

  status?: Event["status"];
}

export interface UpdateEventPayload {
  title?: string;
  description?: string;

  start_time?: string;
  end_time?: string;

  location?: string;
  virtual_link?: string;

  organizer?: string;
  content?: any;

  attachments?: EventAttachmentInput[];
  attachment_ids?: EventAttachmentInput[];
  event_category_id?: string;  // replaces old category_ids array

  publish_start?: string;
  publish_end?: string;

  status?: Event["status"];
}