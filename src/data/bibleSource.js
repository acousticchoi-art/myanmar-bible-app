// A failed shared download (KJV or a Korean partition) should be retried
// on a new search, not once for every book in the same search.
export async function readSource(url, format, signal) {
  const timeout = AbortSignal.timeout?.(45000)
  const requestSignal = signal && timeout && AbortSignal.any
    ? AbortSignal.any([signal, timeout])
    : signal || timeout
  const response = await fetch(url, { signal: requestSignal })
  if (!response.ok) throw new Error('Bible source unavailable')
  return response[format]()
}

export async function sharedSource(key, failedSources, load) {
  if (failedSources?.has(key)) throw new Error('Bible source unavailable')
  try {
    return await load()
  } catch (error) {
    failedSources?.add(key)
    throw error
  }
}
