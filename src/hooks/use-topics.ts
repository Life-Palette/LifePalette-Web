import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { queryKeys } from "@/constants/query-keys";
import { adaptPage, topicsApi, usersApi } from "@/services/api";
import type { TopicUpdate } from "@/services/api/content";
import type { ImageMarker } from "@/types";
import { transformTopic } from "@/utils/transformers";
import { useInfiniteList } from "./use-infinite-list";

// ============ 查询 ============

/** 话题列表（普通分页） */
export const useTopics = (params?: {
  page?: number;
  size?: number;
  sort?: string;
  keywords?: string;
  tagId?: number;
}) =>
  useQuery({
    queryFn: async () => {
      const res = await topicsApi.list({
        content_preview: true,
        page: params?.page,
        page_size: params?.size,
        search: params?.keywords,
        sort: params?.sort,
        tag_id: params?.tagId,
      });
      const pg = adaptPage(res.result);
      return { items: pg.list.map(transformTopic), ...pg };
    },
    queryKey: queryKeys.topics.list(params),
    staleTime: 10 * 60 * 1000,
  });

/** 话题列表（无限滚动） */
export const useInfiniteTopics = (params?: {
  size?: number;
  sort?: string;
  keywords?: string;
  tagId?: number;
  userSecUid?: string;
}) =>
  useInfiniteList(
    queryKeys.topics.infinite(params),
    (page) =>
      topicsApi.list({
        content_preview: true,
        page,
        page_size: params?.size || 20,
        search: params?.keywords,
        sort: params?.sort,
        tag_id: params?.tagId,
        user_uid: params?.userSecUid,
      }),
    { transform: transformTopic }
  );

/** 用户点赞的话题（无限滚动） */
export const useInfiniteLikedTopics = (userSecUid?: string) =>
  useInfiniteList(
    queryKeys.likes.infinite(userSecUid ?? "", {}),
    (page) => usersApi.getLikes(userSecUid ?? "", { page, page_size: 20 }),
    {
      enabled: !!userSecUid,
      transform: transformTopic,
    }
  );

/** 用户收藏的话题（无限滚动） */
export const useInfiniteCollectedTopics = (userSecUid?: string) =>
  useInfiniteList(
    queryKeys.collections.infinite(userSecUid ?? "", {}),
    (page) =>
      usersApi.getCollections(userSecUid ?? "", { page, page_size: 20 }),
    {
      enabled: !!userSecUid,
      transform: transformTopic,
    }
  );

// ============ 变更 ============

/** 创建话题 */
export const useCreateTopic = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      title: string;
      content: string;
      content_type?: string;
      tags?: string[];
      file_sec_uids?: string[];
      image_markers?: Record<string, ImageMarker[]>;
    }) => {
      const res = await topicsApi.create(data);
      return transformTopic(res.result);
    },
    onError: (err) => toast.error("发布失败", { description: err.message }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.topics.all });
      toast.success("发布成功");
    },
  });
};

export const useTopicForEdit = (secUid: string, enabled: boolean) =>
  useQuery({
    enabled: enabled && !!secUid,
    queryFn: async () => {
      const res = await topicsApi.getBySecUid(secUid, {
        include_location: true,
        include_trip_files: true,
      });
      if (!res.result) {
        throw new Error("找不到这条动态");
      }
      return transformTopic({ ...res.result, content_preview: undefined });
    },
    queryKey: [...queryKeys.topics.detail(secUid), "edit"],
    refetchOnWindowFocus: false,
    retry: false,
  });

/** 更新话题 */
export const useUpdateTopic = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      secUid,
      ...data
    }: { secUid: string } & TopicUpdate) => {
      const res = await topicsApi.update(secUid, data);
      return transformTopic(res.result);
    },
    onSuccess: (_, { image_locations, image_markers }) => {
      qc.invalidateQueries({ queryKey: queryKeys.topics.all });
      qc.invalidateQueries({ queryKey: queryKeys.likes.all });
      qc.invalidateQueries({ queryKey: queryKeys.collections.all });
      if (
        Object.keys(image_locations ?? {}).length ||
        Object.keys(image_markers ?? {}).length
      ) {
        qc.invalidateQueries({ queryKey: queryKeys.files.all });
      }
      toast.success("更新成功");
    },
  });
};

/** 删除话题 */
export const useDeleteTopic = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (secUid: string) => topicsApi.delete(secUid),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.topics.all }),
  });
};
