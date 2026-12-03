// Lo comido los últimos días (para que la IA no repita platos).
import { useQuery } from "@tanstack/react-query";
import { getRecentDishes } from "../../../api/menuV2";

export const RECENT_DAYS = 14;

export const useRecentDishes = (homeId, enabled = true) => useQuery({
  queryKey: ["menuV2", homeId, "recentDishes", RECENT_DAYS],
  queryFn: () => getRecentDishes(homeId, RECENT_DAYS),
  enabled: Boolean(homeId) && enabled,
  staleTime: 60_000,
});
