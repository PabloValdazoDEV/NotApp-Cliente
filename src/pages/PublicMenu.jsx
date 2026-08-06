import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router";
import MenuDisplay from "../components/Menu/MenuDisplay";
import { getPublicMenu } from "../api/menu";
import { PageSkeleton } from "../components/Skeleton/Skeleton";

export default function PublicMenu() {
  const { token } = useParams();

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["publicMenu", token],
    queryFn: () => getPublicMenu(token),
    refetchInterval: 60000,
  });

  if (isLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#f5f7fb] p-5">
        <PageSkeleton />
      </div>
    );
  }

  if (data?.success === false) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#f5f7fb] p-5 text-center">
        <h1 className="text-2xl font-black text-gray-950">Menú no disponible</h1>
        <p className="mt-2 max-w-md text-gray-600">
          {data.message || "Este enlace no existe o se ha renovado."}
        </p>
      </div>
    );
  }

  return (
    <MenuDisplay
      homeName={data?.home?.name}
      weeks={data?.weeks || []}
      publicView
      onRefresh={() => refetch()}
      refreshing={isFetching}
      autoResetToToday
    />
  );
}
