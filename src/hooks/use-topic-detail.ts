import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/constants/query-keys";
import { commentsApi, topicsApi } from "@/services/api";
import { transformComment, transformTopic } from "@/utils/transformers";

/** 话题详情 */
interface TopicViewer {
  enabled: boolean;
  viewerId: string | null;
}

export const useTopicDetail = (
  secUid: string,
  { enabled, viewerId, fresh = false }: TopicViewer & { fresh?: boolean }
) =>
  useQuery({
    enabled: enabled && !!secUid,
    queryFn: async ({ signal }) => {
      const res = await topicsApi.getBySecUid(secUid, undefined, {
        cache: "no-store",
        signal,
      });
      if (!res.result || typeof res.result !== "object") {
        throw new Error("无法读取动态");
      }
      return transformTopic({ ...res.result, content_preview: undefined });
    },
    queryKey: [...queryKeys.topics.detail(secUid), { viewerId }],
    refetchOnMount: fresh ? "always" : true,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

function readComments(result: unknown) {
  return result &&
    typeof result === "object" &&
    "list" in result &&
    Array.isArray(result.list)
    ? result.list.map(transformComment)
    : [];
}

/** 话题评论列表 */
export const useComments = (
  topicSecUid: string,
  { enabled, viewerId }: TopicViewer
) =>
  useQuery({
    enabled: enabled && !!topicSecUid,
    queryFn: async () => {
      const res = await commentsApi.listByTopic(topicSecUid, {
        page: 1,
        page_size: 50,
      });
      return readComments(res.result);
    },
    queryKey: queryKeys.comments.byTopic(topicSecUid, { viewerId }),
    staleTime: 2 * 60 * 1000,
  });

/** 评论回复列表 */
export const useCommentReplies = (commentSecUid: string, enabled = true) =>
  useQuery({
    enabled: enabled && !!commentSecUid,
    queryFn: async () => {
      const res = await commentsApi.list({ page: 1, page_size: 50 });
      return readComments(res.result);
    },
    queryKey: ["commentReplies", commentSecUid],
    staleTime: 2 * 60 * 1000,
  });

/** 创建评论 */
export const useCreateComment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: {
      content: string;
      topicSecUid: string;
      parentSecUid?: string;
    }) => {
      const res = await commentsApi.create({
        content: data.content,
        parent_sec_uid: data.parentSecUid,
        topic_sec_uid: data.topicSecUid,
      });
      return res.result;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: queryKeys.comments.all });
    },
  });
};

/** 删除评论 */
export const useDeleteComment = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (secUid: string) => commentsApi.delete(secUid),
    onSuccess: () => qc.invalidateQueries({ queryKey: queryKeys.comments.all }),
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
