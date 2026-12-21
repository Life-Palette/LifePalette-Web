/* biome-ignore-all lint/style/noNestedTernary: this existing integration requires the current implementation */
/* biome-ignore-all lint/suspicious/noUnnecessaryConditions: this existing integration requires the current implementation */
/* biome-ignore-all lint/performance/noJsxPropsBind: comment controls intentionally capture local reply state */

import { motion } from "framer-motion";
import { ChevronDown, MessageCircle, Reply, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/confirm-dialog";
import LoadingSpinner from "@/components/common/loading-spinner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useIsAuthenticated } from "@/hooks/use-auth";
import { useDeleteComment } from "@/hooks/use-topic-detail";
import { getUserAvatar } from "@/utils/avatar";
import { formatRelativeTime } from "@/utils/date";

interface CommentUser {
  avatarInfo?: {
    url: string;
  };
  id: number;
  name: string;
  username?: string;
}

interface CommentReply {
  content: string;
  createdAt: string;
  id: number;
  user: CommentUser;
  userId: number;
}

interface Comment {
  content: string;
  createdAt: string;
  id: number;
  replies?: CommentReply[];
  repliesCount?: number;
  topicId: number;
  user: CommentUser;
  userId: number;
}

interface CommentSectionProps {
  comments: Comment[];
  isLoading: boolean;
  onCreateComment: (content: string) => Promise<void>;
  onCreateReply: (
    commentId: number,
    content: string,
    replyToUserId?: number
  ) => Promise<void>;
}

// 回复项组件
function ReplyItem({
  reply,
  replyIdx,
  currentUserId,
  onDelete,
}: {
  reply: CommentReply;
  replyIdx: number;
  currentUserId?: number;
  onDelete?: () => void;
}) {
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const deleteCommentMutation = useDeleteComment();
  const isOwnReply = currentUserId === reply.userId;

  const handleDeleteReply = async () => {
    try {
      await deleteCommentMutation.mutateAsync(reply.id);
      onDelete?.();
    } catch (error) {
      console.error("删除回复失败:", error);
    }
  };

  return (
    <motion.div
      animate={{ opacity: 1, x: 0 }}
      className="group flex gap-2.5 py-2"
      initial={{ opacity: 0, x: -10 }}
      transition={{ delay: replyIdx * 0.03 }}
    >
      <Avatar className="h-6 w-6 flex-shrink-0 rounded-full">
        <AvatarImage alt={reply.user.name} src={getUserAvatar(reply.user)} />
        <AvatarFallback className="bg-muted text-muted-foreground text-[10px]">
          {reply.user.name.charAt(0)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0 flex-1">
        <div className="mb-1 flex items-center gap-2">
          <span className="text-foreground text-xs font-medium">
            {reply.user.name}
          </span>
          <span className="text-muted-foreground text-[11px]">
            {formatRelativeTime(reply.createdAt)}
          </span>
          {!!isOwnReply && (
            <>
              <button
                className="text-muted-foreground flex h-5 w-5 items-center justify-center p-0 opacity-0 transition-all group-hover:opacity-100 hover:text-red-500"
                onClick={() => setShowDeleteConfirm(true)}
                type="button"
              >
                <Trash2 size={12} />
              </button>
              <ConfirmDialog
                confirmText="删除"
                description="删除后将无法恢复"
                onConfirm={handleDeleteReply}
                onOpenChange={setShowDeleteConfirm}
                open={showDeleteConfirm}
                title="确定要删除这条回复吗？"
                variant="destructive"
              />
            </>
          )}
        </div>
        <p className="text-foreground text-xs leading-relaxed break-words">
          {reply.content}
        </p>
      </div>
    </motion.div>
  );
}

// 单个评论项组件
function CommentItem({
  comment,
  idx,
  isAuthenticated,
  currentUserId,
  onCreateReply,
}: {
  comment: Comment;
  idx: number;
  isAuthenticated: boolean;
  currentUserId?: number;
  onCreateReply: (
    commentId: number,
    content: string,
    replyToUserId?: number
  ) => Promise<void>;
}) {
  const [replyingTo, setReplyingTo] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isExpanded, setIsExpanded] = useState(
    comment.replies && comment.replies.length > 0
  );
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const replies = comment.replies || [];
  const repliesCount = comment.repliesCount ?? replies.length;

  const deleteCommentMutation = useDeleteComment();
  const isOwnComment = currentUserId === comment.userId;

  const handleSubmitReply = async () => {
    if (!(replyText.trim() && isAuthenticated)) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreateReply(comment.id, replyText.trim(), comment.userId);
      setReplyText("");
      setReplyingTo(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleReplies = () => {
    setIsExpanded(!isExpanded);
  };

  const handleDeleteComment = async () => {
    try {
      await deleteCommentMutation.mutateAsync(comment.id);
    } catch (error) {
      console.error("删除评论失败:", error);
    }
  };

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="group border-border/60 border-b py-4 last:border-0"
      initial={{ opacity: 0, y: 10 }}
      transition={{ delay: idx * 0.05 }}
    >
      <div className="flex gap-3">
        <Avatar className="h-8 w-8 flex-shrink-0 rounded-full">
          <AvatarImage
            alt={comment.user.name}
            src={getUserAvatar(comment.user)}
          />
          <AvatarFallback className="bg-muted text-muted-foreground text-xs">
            {comment.user.name.charAt(0)}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-foreground text-sm font-medium">
                {comment.user.name}
              </span>
              <span className="text-muted-foreground text-xs">
                {formatRelativeTime(comment.createdAt)}
              </span>
            </div>

            {!!isOwnComment && (
              <>
                <Button
                  className="text-muted-foreground h-6 w-6 p-0 opacity-0 transition-all group-hover:opacity-100 hover:text-red-500"
                  onClick={() => setShowDeleteConfirm(true)}
                  size="sm"
                  variant="ghost"
                >
                  <Trash2 size={14} />
                </Button>
                <ConfirmDialog
                  confirmText="删除"
                  description="删除后将无法恢复"
                  onConfirm={handleDeleteComment}
                  onOpenChange={setShowDeleteConfirm}
                  open={showDeleteConfirm}
                  title="确定要删除这条评论吗？"
                  variant="destructive"
                />
              </>
            )}
          </div>
          <p className="text-foreground mb-2 text-sm leading-relaxed break-words">
            {comment.content}
          </p>

          <div className="flex items-center gap-2">
            {repliesCount > 0 ? (
              <Button
                className="h-auto p-0 text-xs"
                onClick={toggleReplies}
                variant="ghost"
              >
                <motion.div
                  animate={{
                    rotate: isExpanded ? 180 : 0,
                  }}
                  transition={{ duration: 0.2 }}
                >
                  <ChevronDown size={12} />
                </motion.div>
                <span className="ml-1">{repliesCount} 条回复</span>
              </Button>
            ) : null}

            {!!isAuthenticated && (
              <Button
                className="h-auto p-0 text-xs"
                onClick={() => {
                  setReplyingTo(!replyingTo);
                  setReplyText("");
                }}
                variant="ghost"
              >
                <Reply size={12} />
                <span className="ml-1">回复</span>
              </Button>
            )}
          </div>

          {!!replyingTo && (
            <motion.div
              animate={{ height: "auto", opacity: 1 }}
              className="border-border bg-muted/40 mt-2.5 space-y-2 rounded-lg border p-3"
              initial={{ height: 0, opacity: 0 }}
            >
              <Textarea
                className="bg-background focus-visible:ring-ring min-h-[50px] resize-none border-0 text-sm focus-visible:ring-1"
                onChange={(e) => setReplyText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    handleSubmitReply();
                  }
                }}
                placeholder={`回复 @${comment.user.name}`}
                value={replyText}
              />
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground text-[11px]">
                  {replyText.length}/1000
                </span>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      setReplyingTo(false);
                      setReplyText("");
                    }}
                    size="sm"
                    variant="ghost"
                  >
                    取消
                  </Button>
                  <Button
                    disabled={!replyText.trim() || isSubmitting}
                    onClick={handleSubmitReply}
                    size="sm"
                  >
                    {isSubmitting ? (
                      <LoadingSpinner size="sm" />
                    ) : (
                      <>
                        <Send className="mr-1" size={11} />
                        发送
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}

          {!!isExpanded && (
            <motion.div
              animate={{ height: "auto", opacity: 1 }}
              className="bg-muted/20 mt-3 overflow-hidden rounded-lg px-3"
              initial={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              {replies.length > 0 ? (
                <div className="divide-border/30 divide-y">
                  {replies.map((reply: CommentReply, replyIdx: number) => (
                    <ReplyItem
                      currentUserId={currentUserId}
                      key={reply.id}
                      onDelete={undefined}
                      reply={reply}
                      replyIdx={replyIdx}
                    />
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center">
                  <p className="text-muted-foreground/60 text-xs">暂无回复</p>
                </div>
              )}
            </motion.div>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function CommentSection({
  comments,
  isLoading,
  onCreateComment,
  onCreateReply,
}: CommentSectionProps) {
  const [commentText, setCommentText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { isAuthenticated, user } = useIsAuthenticated();

  const handleSubmitComment = async () => {
    if (!(commentText.trim() && isAuthenticated)) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onCreateComment(commentText.trim());
      setCommentText("");
    } catch (error: unknown) {
      toast.error(
        error instanceof Error ? error.message : "评论发布失败，请重试"
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="border-border space-y-3 border-t pt-4" data-topic-comments>
      <div className="flex items-center justify-between">
        <h3 className="text-foreground text-sm font-semibold">
          评论{" "}
          <span className="text-muted-foreground ml-1 text-xs">
            {comments?.length || 0}
          </span>
        </h3>
      </div>

      <div>
        {isLoading ? (
          <div className="py-12 text-center">
            <LoadingSpinner className="mb-2" size="md" />
          </div>
        ) : comments && comments.length > 0 ? (
          <div className="space-y-0">
            {comments.map((comment, idx) => (
              <CommentItem
                comment={comment}
                currentUserId={user?.id}
                idx={idx}
                isAuthenticated={isAuthenticated}
                key={comment.id}
                onCreateReply={onCreateReply}
              />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-sm">还没有评论</p>
        )}
      </div>
      <div data-topic-comment-actions>
        {isAuthenticated ? (
          <div className="border-border bg-background space-y-3 rounded-lg border p-3.5">
            <Textarea
              className="text-foreground placeholder:text-muted-foreground min-h-[70px] resize-none border-0 bg-transparent text-sm focus:outline-none focus-visible:ring-0"
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  handleSubmitComment();
                }
              }}
              placeholder="添加评论..."
              value={commentText}
            />
            <div className="border-border/60 flex items-center justify-between border-t pt-3">
              <span className="text-muted-foreground font-mono text-xs">
                {commentText.length}/1000
              </span>
              <Button
                disabled={!commentText.trim() || isSubmitting}
                onClick={handleSubmitComment}
                size="sm"
              >
                {isSubmitting ? <LoadingSpinner size="sm" /> : "发布"}
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground flex items-center gap-2 text-sm">
            <MessageCircle aria-hidden size={16} />
            登录后参与讨论
          </p>
        )}
      </div>
    </div>
  );
}
