import { fetchAndBuildBknSnapshot } from "../src/lib/formasi";

async function handleSync(): Promise<Response> {
  try {
    const snapshot = await fetchAndBuildBknSnapshot();
    return Response.json(
      { ok: true, snapshot },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return Response.json(
      { ok: false, error: message },
      {
        status: 502,
        headers: {
          "Cache-Control": "no-store",
        },
      },
    );
  }
}

export async function GET(): Promise<Response> {
  return handleSync();
}

export async function POST(): Promise<Response> {
  return handleSync();
}
