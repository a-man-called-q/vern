// Each upstream has its own circuit. Only replay requests that have no side effects.
export function resilientFetch(
  request: (url: string, init: RequestInit) => Promise<Response> = fetch,
  clock = Date.now,
) {
  const circuits = new Map<
    string,
    { failures: number; until: number; probe: boolean; version: number }
  >()
  return async (
    url: string,
    init: RequestInit & { decompress?: boolean } = {},
    options: { timeout?: number; retries?: number } = {},
  ) => {
    const key = new URL(url).origin
    const state = circuits.get(key) ?? { failures: 0, until: 0, probe: false, version: 0 }
    circuits.set(key, state)
    if (state.probe || state.until > clock())
      return Response.json(
        { error: "Service unavailable" },
        {
          status: 503,
          headers: { "retry-after": String(Math.max(1, Math.ceil((state.until - clock()) / 1000))) },
        },
      )
    const version = state.version
    const probing = !!state.until
    state.probe = probing
    const retries =
      !state.probe && !init.body && ["GET", "HEAD"].includes(init.method ?? "GET")
        ? Math.min(2, Math.max(0, Math.trunc(options.retries ?? 1)))
        : 0
    let result: Response
    try {
      for (let n = 0; ; n++) {
        const timeout = AbortSignal.timeout(
          Math.min(90000, Math.max(1, Math.trunc(options.timeout ?? 15000))),
        )
        try {
          result = await request(url, {
            ...init,
            signal: init.signal ? AbortSignal.any([timeout, init.signal]) : timeout,
          })
        } catch {
          if (init.signal?.aborted) return new Response(null, { status: 499 })
          result = Response.json(
            { error: "Upstream unavailable" },
            { status: timeout.aborted ? 504 : 502 },
          )
        }
        if (
          ![502, 503, 504].includes(result.status) ||
          !(n < retries) ||
          result.headers.has("retry-after")
        )
          break
        await result.body?.cancel()
        await new Promise((r) => setTimeout(r, 100 * 2 ** n))
      }
      if (state.version === version) {
        if (result.status >= 500) {
          if (++state.failures >= 4) {
            state.until = clock() + 5000
            state.version++
          }
        } else {
          state.failures = 0
          state.until = 0
        }
      }
      return result
    } finally {
      if (probing) state.probe = false
    }
  }
}
