import api from "./client";

export interface User {
  id: string;
  email: string;
  name: string;
}

export async function login(email: string, password: string): Promise<{ token: string; user: User }> {
  const { data } = await api.post("/auth/login", { email, password });
  return data;
}

export async function register(email: string, name: string, password: string): Promise<{ token: string; user: User }> {
  const { data } = await api.post("/auth/register", { email, name, password });
  return data;
}

export async function getMe(): Promise<User> {
  const { data } = await api.get("/auth/me");
  return data;
}
