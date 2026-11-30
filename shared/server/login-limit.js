const failureWindowMs = 10 * 60 * 1000;
const lockDurationMs = 5 * 60 * 1000;
const maxFailures = 5;

export function createLoginLimit(now = Date.now) {
    const accounts = new Map();
    let nextCleanup = 0;

    return function beginAttempt(id) {
        const time = now();
        if (time >= nextCleanup) {
            for (const [key, account] of accounts) {
                if (!account.pending && account.lockedUntil <= time &&
                    (account.failures.at(-1) ?? -Infinity) <= time - failureWindowMs) {
                    accounts.delete(key);
                }
            }
            nextCleanup = time + 60_000;
        }

        const account = accounts.get(id) ?? {failures: [], lockedUntil: 0, pending: 0};
        if (account.lockedUntil > time) {
            return {retryAfter: Math.ceil((account.lockedUntil - time) / 1000)};
        }
        account.failures = account.failures.filter(failedAt => failedAt > time - failureWindowMs);
        if (account.failures.length + account.pending >= maxFailures) {
            return {retryAfter: 1};
        }

        accounts.set(id, account);
        account.pending++;
        return {
            finish(outcome) {
                account.pending--;
                if (outcome === 'success') account.failures = [];
                if (outcome === 'rejected') {
                    const finishedAt = now();
                    account.failures = account.failures.filter(failedAt => failedAt > finishedAt - failureWindowMs);
                    account.failures.push(finishedAt);
                    if (account.failures.length >= maxFailures) {
                        account.failures = [];
                        account.lockedUntil = finishedAt + lockDurationMs;
                        return lockDurationMs / 1000;
                    }
                }
                if (!account.pending && !account.failures.length) accounts.delete(id);
            }
        };
    };
}
