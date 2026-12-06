/** Network errors in plain words (Safari says "Load failed", Chrome "Failed to fetch" / "network error"). */
export function friendlyError(msg: string): string {
  if (/load failed|failed to fetch|network ?error|networkerror|^network$|the network connection was lost|err_/i.test(msg)) {
    return "The connection to the server dropped and couldn't be picked up again. This usually happens when the phone locks or you switch apps during a run, or the network changes. Keep this screen open while the agents work (big runs take 3-5 minutes) and run it again.";
  }
  return msg;
}
