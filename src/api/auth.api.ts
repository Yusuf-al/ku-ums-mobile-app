import { request, requestData } from "@/lib/http";
import type { LoginPayload, LoginResult, UserData } from "@/types/auth";

export const loginApi = (payload: LoginPayload) =>
  requestData<LoginResult>("/auth/login", { method: "POST", body: payload, auth: false });

export const logoutApi = () => request<unknown>("/auth/logout", { method: "POST" });

export const getUserDataApi = (signal?: AbortSignal) =>
  requestData<UserData>("/user/user-data", { signal });

/** Returns new tokens, because the old ones stop working on every device. A wrong old password is a 403. */
export const changePasswordApi = (payload: { oldPassword: string; newPassword: string }) =>
  requestData<LoginResult>("/user/change-password", { method: "POST", body: payload });
