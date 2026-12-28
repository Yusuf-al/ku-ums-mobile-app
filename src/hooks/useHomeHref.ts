import { useAuth } from "@/context/AuthContext";

/** Where "Home" is for the signed-in role: "/" for students, "/teacher" for teachers. */
export function useHomeHref(): "/" | "/teacher" {
  const { role } = useAuth();
  return role === "TEACHER" ? "/teacher" : "/";
}
