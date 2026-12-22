import { authMiddleware } from "@descope/nextjs-sdk/server";

// Everything except these routes needs a signed-in user.
export default authMiddleware({
  projectId: process.env.NEXT_PUBLIC_DESCOPE_PROJECT_ID,
  redirectUrl: "/sign-in",
  publicRoutes: ["/", "/sign-in", "/api/health", "/models/demo", "/brands/demo", "/share/*", "/api/webhooks/*"],
});

export const config = {
  matcher: ["/((?!.+\\.[\\w]+$|_next).*)", "/", "/(api|trpc)(.*)"],
};
