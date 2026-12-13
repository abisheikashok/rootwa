import { supabase } from "./supabase";
import { getProfile, homeForRole } from "./auth";
import type { Role } from "./auth";

/**
 * Call at the top of a dashboard's load() / useEffect.
 * Returns true if the current user is allowed, false and redirects otherwise.
 * allowedRoles: which roles may view this page.
 * For worker pages, also checks that the URL id matches the profile's worker_id (unless staff/admin).
 */
export async function guardRole(opts: {
  allowedRoles: Role[];
  urlId?: string; // the :id from the route (worker id or employer id)
  idKind?: "worker" | "employer";
}): Promise<{ ok: boolean; profile: Awaited<ReturnType<typeof getProfile>> }> {
  const profile = await getProfile();
  if (!profile) {
    // not logged in — middleware should have redirected, but handle anyway
    window.location.href = "/auth/login";
    return { ok: false, profile: null };
  }
  if (!opts.allowedRoles.includes(profile.role)) {
    // wrong role → send to their own dashboard
    window.location.href = homeForRole(profile);
    return { ok: false, profile };
  }
  // worker/employer: must be viewing their own record (staff/admin can view any)
  if (opts.urlId && opts.idKind && profile.role !== "staff" && profile.role !== "admin") {
    const ownId = opts.idKind === "worker" ? profile.worker_id : profile.employer_id;
    if (ownId && ownId !== opts.urlId) {
      window.location.href = homeForRole(profile);
      return { ok: false, profile };
    }
  }
  return { ok: true, profile };
}
