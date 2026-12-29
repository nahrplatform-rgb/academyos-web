const COMMIT_SHA = /^[a-f0-9]{40}$/i;

export const dynamic = "force-dynamic";

export function GET() {
  if (process.env.VERCEL_ENV === "production") {
    return Response.json(
      { error: "Not found." },
      { status: 404, headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" } },
    );
  }
  const configured = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
  const commitSha = COMMIT_SHA.test(configured) ? configured.toLowerCase() : null;
  return Response.json(
    { commit_sha: commitSha },
    {
      status: commitSha ? 200 : 503,
      headers: {
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    },
  );
}
