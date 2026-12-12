import { supabase } from "./supabase";

export type Role = "worker" | "employer" | "staff" | "admin";

export type Profile = {
  id: string;
  user_id: string;
  role: Role;
  worker_id: string | null;
  employer_id: string | null;
};

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export async function getProfile(): Promise<Profile | null> {
  const session = await getSession();
  if (!session) return null;
  const { data, error } = await supabase.from("profiles").select("*").eq("user_id", session.user.id).single();
  if (error || !data) return null;
  return data as Profile;
}

export async function signOut() {
  await supabase.auth.signOut();
  window.location.href = "/auth/login";
}

export function homeForRole(p: Profile): string {
  if (p.role === "worker" && p.worker_id) return `/worker/${p.worker_id}`;
  if (p.role === "employer" && p.employer_id) return `/employer/${p.employer_id}`;
  if (p.role === "staff") return "/staff";
  if (p.role === "admin") return "/admin";
  return "/";
}
