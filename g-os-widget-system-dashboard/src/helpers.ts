// Petites fonctions locales : un widget independant n'importe rien de g-os.
export function cpuUsage(previous: any, current: any): number | null {
    if (!previous)
        return null;
    const total = current.cpuTotal - previous.cpuTotal;
    const idle = current.cpuIdle - previous.cpuIdle;
    return total > 0 ? Math.max(0, Math.min(100, Math.round((1 - idle / total) * 100))) : null;
}

export function errorMessage(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
}
