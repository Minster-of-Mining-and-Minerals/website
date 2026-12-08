import { baseApi } from "../baseApi";

/* ---------- Dashboard overview (GET /dashboard-analytics/overview) ---------- */

export type DashboardRange = 7 | 30 | 90;
export interface Trend {
  value: number;
  /** % change against the previous period; null when there is nothing to compare. */
  change: number | null;
}
export interface DashboardOverview {
  range: DashboardRange;
  attention: {
    pendingComments: number;
    messagesThisWeek: number;
    draftCount: number;
    scheduledCount: number;
    nextScheduledAt: string | null;
    closingSoon: number;
  };
  performance: {
    readers: Trend;
    likes: number;
    comments: number;
    published: number;
    readersPerDay: { date: string; readers: number }[];
    topArticles: {
      news_id: string;
      title: string;
      cover: { file_path: string; file_path_thumb?: string | null; file_path_medium?: string | null; mime_type?: string | null } | null;
      readers: number;
      likes: number;
      dislikes: number;
      comments: number;
    }[];
  };
  events: { id: string; title: string; start: string; location: string | null; category: string | null }[];
  /** Only for users who can see the user list. */
  users: { active: number; inactive: number } | null;
}

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getDashboardOverview: builder.query<DashboardOverview, DashboardRange>({
      query: (range) => `/dashboard-analytics/overview?range=${range}`,
      transformResponse: (res: { data: DashboardOverview }) => res.data,
      providesTags: ["AuditLogs", "User", "Message", "News", "Event", "Tender", "Vacancy"],
      keepUnusedDataFor: 60,
    }),
  }),
});

export const { useGetDashboardOverviewQuery } = dashboardApi;
