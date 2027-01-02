import type { MediaLocation } from "@life-palette/ui";
import type { ImageMarker } from "@/types";
import type { TopicTrip } from "@/utils/trip-route";
import { http } from "../http";

// ============ 话题 ============

export interface TopicParams {
  content_preview?: boolean;
  is_pinned?: boolean;
  page?: number;
  page_size?: number;
  search?: string;
  sort?: string;
  tag_id?: number;
  user_uid?: string;
}

export interface TopicUpdate {
  content?: string;
  content_type?: string;
  file_sec_uids?: string[];
  image_locations?: Record<string, MediaLocation | null>;
  image_markers?: Record<string, ImageMarker[]>;
  is_pinned?: boolean;
  tags?: string[];
  title?: string;
}

export const topicsApi = {
  create: (data: {
    title?: string;
    content?: string;
    content_type?: string;
    file_sec_uids?: string[];
    image_markers?: Record<string, ImageMarker[]>;
    tags?: string[];
    is_pinned?: boolean;
  }) => http.post("/topics", data),
  delete: (secUid: string) => http.del(`/topics/${secUid}`),
  getBySecUid: (
    secUid: string,
    params?: { include_location?: boolean; include_trip_files?: boolean },
    options?: Pick<RequestInit, "cache" | "signal">
  ) => http.get(`/topics/${secUid}`, params, options),
  getTrip: (secUid: string, options?: Pick<RequestInit, "signal">) =>
    http.get<TopicTrip>(`/topics/${secUid}/trip`, undefined, options),
  list: (params?: TopicParams) => http.get("/topics", params),
  update: (secUid: string, data: TopicUpdate) =>
    http.put(`/topics/${secUid}`, data),
};

// ============ 评论 ============

export const commentsApi = {
  create: (data: {
    topic_sec_uid: string;
    content: string;
    parent_sec_uid?: string;
  }) => http.post("/comments", data),
  delete: (secUid: string) => http.del(`/comments/${secUid}`),
  getBySecUid: (secUid: string) => http.get(`/comments/${secUid}`),
  list: (params?: {
    page?: number;
    page_size?: number;
    user_sec_uid?: string;
    sort?: string;
  }) => http.get("/comments", params),
  listByTopic: (
    topicSecUid: string,
    params?: { page?: number; page_size?: number; sort?: string }
  ) => http.get(`/topics/${topicSecUid}/comments`, params),
};

// ============ 标签 ============

export const tagsApi = {
  create: (data: { title: string }) => http.post("/tags", data),
  delete: (id: number) => http.del(`/tags/${id}`),
  getById: (id: number) => http.get(`/tags/${id}`),
  list: (params?: {
    page?: number;
    page_size?: number;
    sort?: string;
    search?: string;
  }) => http.get("/tags", params),
  update: (id: number, data: { title: string }) =>
    http.put(`/tags/${id}`, data),
};
