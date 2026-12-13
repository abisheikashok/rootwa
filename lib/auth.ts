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
  // Try session first (fast path: localStorage)
  let session = await getSession();
  // If no session, try getUser which validates the cookie via the server
  if (!session) {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;
    const { data, error } = await supabase.from("profiles").select("*").eq("user_id", user.id).single();
    if (error || !data) return null;
    return data as Profile;
  }
  const { data, error } = await supabase.from("profiles").select("*").eq("user_id", session.user.id).single();
  if (error || !data) return null;
  return data as Profile;
}

export async function signOut() {
  await supabase.auth.signOut();
  window.location.href = "/auth/login";
}

export function homeForRole(p: Profile): string {
  if (p.role === "worker") return p.worker_id ? `/worker/${p.worker_id}` : "/worker/me";
  if (p.role === "employer") return p.employer_id ? `/employer/${p.employer_id}` : "/employer/me";
  if (p.role === "staff") return "/staff";
  if (p.role === "admin") return "/admin";
  return "/";
}

export async function getProfileWithError(): Promise<{ profile: Profile | null; error: string | null }> {
  const p = await getProfile();
  if (p) return { profile: p, error: null };
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) return { profile: null, error: "No session — please log in again." };
  const { data, error } = await supabase.from("profiles").select("*").eq("user_id", session.user.id).single();
  if (error) return { profile: null, error: error.message };
  if (!data) return { profile: null, error: "No profile row for this user. Add one in Supabase → profiles." };
  return { profile: data as Profile, error: null };
}
