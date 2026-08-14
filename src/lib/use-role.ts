import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export function useIsAdmin(userId: string) {
  const { data, isLoading } = useQuery({
    queryKey: ["is-admin", userId],
    queryFn: async () => {
      const { data: rows, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId)
        .eq("role", "admin");
      if (error) throw error;
      return (rows ?? []).length > 0;
    },
    enabled: Boolean(userId),
  });

  return { isAdmin: Boolean(data), loading: isLoading };
}
