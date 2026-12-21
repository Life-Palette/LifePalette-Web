import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import LoadingSpinner from "@/components/common/loading-spinner";

const PublishPage = lazy(() => import("../pages/publish-page"));

const EDIT_TOPIC_ID_PATTERN = /^[a-zA-Z0-9_-]+$/u;

function PublishRoute() {
  const { edit } = Route.useSearch();
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <PublishPage editTopicId={edit} key={edit ?? "new-topic"} />
    </Suspense>
  );
}

export const Route = createFileRoute("/publish")({
  component: PublishRoute,
  validateSearch: (search: Record<string, unknown>) => {
    const { edit } = search;
    if (edit === undefined) {
      return { edit };
    }
    return {
      edit:
        typeof edit === "string" && EDIT_TOPIC_ID_PATTERN.test(edit)
          ? edit
          : "",
    };
  },
});
