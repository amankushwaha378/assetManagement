import { skipToken, useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  cancelRequest, createRequest, getApprovalDepartments, getApprovalQueue, getFulfillmentAssets,
  getMyRequests, getRequestCategories, getRequestDetails, getRequestModels, getRequests, reviewRequest,
} from "../services/requests.service";

export function useRequests() {
  return useQuery({
    queryKey: ["requests", "workspace", undefined],
    queryFn: ({ signal }) => getRequests(signal),
  });
}

export function useApprovalQueue() {
  return useQuery({
    queryKey: ["requests", "workspace", { reviewQueue: true }],
    queryFn: ({ signal }) => getApprovalQueue(signal),
  });
}

export function useMyRequests(userId: number) {
  return useQuery({
    queryKey: ["requests", "workspace", { requestedBy: String(userId) }],
    queryFn: ({ signal }) => getMyRequests(userId, signal),
  });
}

export function useRequestDetails(id: number | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ["requests", "detail", id],
    queryFn: id === undefined ? skipToken : ({ signal }) => getRequestDetails(id, signal),
    enabled: id !== undefined && enabled,
  });
}

export function useRequestCategories(enabled = true) {
  return useQuery({
    queryKey: ["categories", "workspace", undefined],
    queryFn: ({ signal }) => getRequestCategories(signal),
    enabled,
  });
}

export function useRequestModels(categoryId: string, open: boolean) {
  return useQuery({
    queryKey: ["models", "workspace", { categoryId }],
    queryFn: ({ signal }) => getRequestModels(categoryId, signal),
    enabled: open && Boolean(categoryId),
  });
}

export function useApprovalDepartments() {
  return useQuery({
    queryKey: ["departments", "workspace", undefined],
    queryFn: ({ signal }) => getApprovalDepartments(signal),
  });
}

export function useFulfillmentAssets(categoryId: number, modelId: number | null) {
  const params = { status: "AVAILABLE", categoryId: String(categoryId), ...(modelId ? { modelId: String(modelId) } : {}) };
  return useQuery({
    queryKey: ["assets", "workspace", params],
    queryFn: ({ signal }) => getFulfillmentAssets(params, signal),
  });
}

function refreshAfterRequestChange(client: QueryClient) {
  return client.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== "session" });
}

export function useCreateRequest() {
  const client = useQueryClient();
  return useMutation({ mutationFn: createRequest, onSuccess: () => refreshAfterRequestChange(client) });
}

export function useReviewRequest() {
  const client = useQueryClient();
  return useMutation({ mutationFn: reviewRequest, onSuccess: () => refreshAfterRequestChange(client) });
}

export function useCancelRequest() {
  const client = useQueryClient();
  return useMutation({ mutationFn: cancelRequest, onSuccess: () => refreshAfterRequestChange(client) });
}
