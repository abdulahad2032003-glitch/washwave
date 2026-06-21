import { QueryClient } from "@tanstack/react-query";

// Rewrite __PORT_5000__ for deployment (set by deploy_website tool)
const API_BASE =
  typeof __PORT_5000__ !== "undefined" ? __PORT_5000__ : "";

declare const __PORT_5000__: string;

export async function apiRequest(
  method: string,
  path: string,
  body?: unknown
): Promise<Response> {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return res;
}

const defaultQueryFn = async ({ queryKey }: { queryKey: readonly unknown[] }) => {
  const [key, ...rest] = queryKey;
  let url = key as string;
  // Build query params from remaining keys
  if (rest.length > 0 && typeof rest[0] === "object" && rest[0] !== null) {
    const params = new URLSearchParams(rest[0] as Record<string, string>);
    url = `${url}?${params}`;
  }
  const res = await fetch(`${API_BASE}${url}`);
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json();
};

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: defaultQueryFn,
      staleTime: 10000,
      retry: 1,
    },
  },
});
