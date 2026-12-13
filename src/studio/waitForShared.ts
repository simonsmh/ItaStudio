// Guide and image promises belong to shared caches. Cancel only this caller's
// wait, so another preview or the live car can still use the decoded result.
export async function waitForShared<T>(job: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return job
  let abort: () => void
  const stopped = new Promise<never>((_, reject) => {
    abort = () => reject(signal.reason)
    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })
  })
  try {
    return await Promise.race([job, stopped])
  } finally {
    signal.removeEventListener('abort', abort!)
  }
}
