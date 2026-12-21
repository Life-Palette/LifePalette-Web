/* biome-ignore-all lint/style/useFilenamingConvention: TanStack Router route params require this filename */

import {
  createFileRoute,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { lazy, Suspense } from "react";
import LoadingSpinner from "@/components/common/loading-spinner";
import PageLayout from "@/components/layout/page-layout";

const SimpleImageDetail = lazy(
  () => import("../components/media/simple-image-detail")
);

export const Route = createFileRoute("/topics/$secUid")({
  component: TopicDetailPage,
});

function TopicDetailPage() {
  const { secUid } = Route.useParams();
  const router = useRouter();
  const navigate = useNavigate();
  const back = () => {
    if (
      router.state.location.state.fromTopicDialog &&
      router.history.canGoBack()
    ) {
      router.history.back();
    } else {
      navigate({ to: "/", replace: true });
    }
  };

  return (
    <PageLayout activeTab="home" showFloatingNav={false}>
      <Suspense fallback={<LoadingSpinner />}>
        <SimpleImageDetail
          isOpen
          key={secUid}
          onClose={back}
          presentation="page"
          topicId={secUid}
        />
      </Suspense>
    </PageLayout>
  );
}
