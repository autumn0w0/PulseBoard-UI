import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

/** Poll a background job until it's done or failed. */
export function useJob(jobId: string | null) {
  return useQuery({
    queryKey: ["job", jobId],
    queryFn: () => api.job(jobId!),
    enabled: !!jobId,
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "done" || s === "failed" ? false : 700;
    },
    staleTime: 0,
  });
}
