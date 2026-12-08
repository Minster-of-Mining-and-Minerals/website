"use strict";

// One call that feeds the admin dashboard: the "needs your attention" counts,
// how the news is read in a time range, and upcoming events.

const db = require("../../models");
const { Op, fn, col, QueryTypes } = require("sequelize");

const DAY = 24 * 60 * 60 * 1000;
const RANGES = [7, 30, 90];

const has = (model, attr) => !!(model && model.rawAttributes && model.rawAttributes[attr]);
/** `deleted_at IS NULL` for tables that have the column but are not paranoid. */
const notDeleted = (model) => (has(model, "deleted_at") && !model.options.paranoid ? { deleted_at: null } : {});
const safe = async (p, fallback) => {
    try {
        return await p;
    } catch (e) {
        console.error("Dashboard overview part failed:", e.message);
        return fallback;
    }
};
const int = (v) => parseInt(v, 10) || 0;
const pctChange = (now, before) => (before ? Math.round(((now - before) / before) * 100) : null);

// Same rule as the public site: the chosen cover, else a headline image, else any image.
const isImage = (a) => a && (a.mime_type?.startsWith("image/") || /\.(jpe?g|png|gif|webp|bmp|svg)$/i.test(a.file_path || ""));
const pickCover = (items) => {
    const images = items.filter((m) => isImage(m.attachment));
    const pick = images.find((m) => m.is_cover) || images.find((m) => m.category === "headline") || images[0];
    if (!pick) return null;
    const a = pick.attachment;
    return { file_path: a.file_path, file_path_thumb: a.file_path_thumb, file_path_medium: a.file_path_medium, mime_type: a.mime_type };
};

const getDashboardOverview = async (req, res) => {
    try {
        const range = RANGES.includes(int(req.query.range)) ? int(req.query.range) : 30;
        const now = new Date();
        const since = new Date(now - range * DAY);
        const before = new Date(now - 2 * range * DAY);
        const weekAgo = new Date(now - 7 * DAY);
        const inAWeek = new Date(+now + 7 * DAY);
        const canSeeUsers = (req.user?.permissions || []).includes("users:read");
        const inRange = (from, to) => ({ [Op.gte]: from, [Op.lt]: to });

        const [
            pendingComments,
            messagesThisWeek,
            draftCount,
            scheduledCount,
            nextScheduled,
            tendersClosing,
            vacanciesClosing,
            readers,
            readersPrev,
            likes,
            comments,
            published,
            perDayRows,
            topRows,
            upcomingEvents,
            users,
        ] = await Promise.all([
            /* needs your attention */
            safe(db.NewsFeedback.count({ where: { is_published: false } }), 0),
            safe(db.Message.count({ where: { created_at: { [Op.gte]: weekAgo } } }), 0),
            safe(db.News.count({ where: { status: "draft", ...notDeleted(db.News) } }), 0),
            safe(db.News.count({ where: { status: "published", published_at: { [Op.gt]: now }, ...notDeleted(db.News) } }), 0),
            safe(
                db.News.min("published_at", { where: { status: "published", published_at: { [Op.gt]: now }, ...notDeleted(db.News) } }),
                null
            ),
            safe(db.Tender.count({ where: { status: "published", closing_date: { [Op.gte]: now, [Op.lte]: inAWeek } } }), 0),
            safe(db.Vacancy.count({ where: { status: "published", application_deadline: { [Op.gte]: now, [Op.lte]: inAWeek } } }), 0),

            /* how the news is read */
            safe(db.NewsRead.count({ where: { last_read_at: inRange(since, now) } }), 0),
            safe(db.NewsRead.count({ where: { last_read_at: inRange(before, since) } }), 0),
            safe(db.NewsReaction.count({ where: { reaction: "like", created_at: inRange(since, now) } }), 0),
            safe(db.NewsFeedback.count({ where: { created_at: inRange(since, now) } }), 0),
            safe(db.News.count({ where: { status: "published", published_at: inRange(since, now), ...notDeleted(db.News) } }), 0),
            // Readers per day, by the day of each reader's latest visit.
            safe(
                db.NewsRead.findAll({
                    attributes: [[fn("DATE", col("last_read_at")), "day"], [fn("COUNT", col("*")), "count"]],
                    where: { last_read_at: { [Op.gte]: since } },
                    group: [fn("DATE", col("last_read_at"))],
                    raw: true,
                }),
                []
            ),
            safe(
                db.sequelize.query(
                    `SELECT n.news_id, n.title,
                            COUNT(r.news_read_id)::int AS readers
                       FROM news n
                       JOIN news_reads r ON r.news_id = n.news_id AND r.last_read_at >= :since
                      WHERE n.deleted_at IS NULL
                   GROUP BY n.news_id, n.title
                   ORDER BY readers DESC
                      LIMIT 5`,
                    { replacements: { since }, type: QueryTypes.SELECT }
                ),
                []
            ),

            /* upcoming events */
            safe(
                db.Event.findAll({
                    where: { start_time: { [Op.gte]: now } },
                    attributes: ["event_id", "title", "start_time", "location"],
                    include: [{ model: db.EventCategory, as: "category", attributes: ["name"], required: false }],
                    order: [["start_time", "ASC"]],
                    limit: 5,
                }),
                []
            ),

            /* user count (users:read only) */
            canSeeUsers
                ? Promise.all([
                      safe(db.User.count({ where: { is_active: true } }), 0),
                      safe(db.User.count({ where: { is_active: false } }), 0),
                  ])
                : null,
        ]);

        const perDayMap = new Map(perDayRows.map((r) => [new Date(r.day).toISOString().slice(0, 10), int(r.count)]));
        const readersPerDay = [];
        for (let i = range - 1; i >= 0; i--) {
            const d = new Date(now - i * DAY).toISOString().slice(0, 10);
            readersPerDay.push({ date: d, readers: perDayMap.get(d) || 0 });
        }

        // Likes, dislikes, comments and cover for the most read articles.
        const topIds = topRows.map((r) => r.news_id);
        const [reactionRows, commentRows, mediaRows] = topIds.length
            ? await Promise.all([
                  safe(
                      db.NewsReaction.findAll({
                          attributes: ["news_id", "reaction", [fn("COUNT", col("*")), "count"]],
                          where: { news_id: { [Op.in]: topIds } },
                          group: ["news_id", "reaction"],
                          raw: true,
                      }),
                      []
                  ),
                  safe(
                      db.NewsFeedback.findAll({
                          attributes: ["news_id", [fn("COUNT", col("*")), "count"]],
                          where: { news_id: { [Op.in]: topIds } },
                          group: ["news_id"],
                          raw: true,
                      }),
                      []
                  ),
                  safe(
                      db.NewsAttachment.findAll({
                          attributes: ["news_id", "is_cover", "category"],
                          where: { news_id: { [Op.in]: topIds } },
                          include: [
                              {
                                  model: db.Attachment,
                                  as: "attachment",
                                  attributes: ["file_path", "file_path_thumb", "file_path_medium", "mime_type"],
                              },
                          ],
                      }),
                      []
                  ),
              ])
            : [[], [], []];

        const topArticles = topRows.map((r) => {
            const rx = (kind) => int(reactionRows.find((x) => x.news_id === r.news_id && x.reaction === kind)?.count);
            return {
                news_id: r.news_id,
                title: r.title,
                cover: pickCover(mediaRows.filter((m) => m.news_id === r.news_id)),
                readers: r.readers,
                likes: rx("like"),
                dislikes: rx("dislike"),
                comments: int(commentRows.find((x) => x.news_id === r.news_id)?.count),
            };
        });

        return res.status(200).json({
            success: true,
            data: {
                range,
                attention: {
                    pendingComments,
                    messagesThisWeek,
                    draftCount,
                    scheduledCount,
                    nextScheduledAt: nextScheduled || null,
                    closingSoon: tendersClosing + vacanciesClosing,
                },
                performance: {
                    readers: { value: readers, change: pctChange(readers, readersPrev) },
                    likes,
                    comments,
                    published,
                    readersPerDay,
                    topArticles,
                },
                events: upcomingEvents.map((e) => ({
                    id: e.event_id,
                    title: e.title,
                    start: e.start_time,
                    location: e.location,
                    category: e.category?.name || null,
                })),
                users: users ? { active: users[0], inactive: users[1] } : null,
            },
        });
    } catch (error) {
        console.error("Dashboard overview error:", error);
        return res.status(500).json({ success: false, message: "Could not load the dashboard." });
    }
};

module.exports = { getDashboardOverview };
