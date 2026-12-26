import { statfsSync, statSync } from "node:fs";
export function health() {
  const root = process.env.FIN_ROOT!;
  function timestamp(name: string) {
    try {
      return statSync(
        root + "/backup-status/backup." + name,
      ).mtime.toISOString();
    } catch {
      return "";
    }
  }
  const disk = statfsSync(root + "/receipts");
  const usage = Math.ceil(100 * (1 - disk.bavail / disk.blocks));
  const success = timestamp("success"),
    verified = timestamp("verified"),
    failed = timestamp("failed");
  return {
    usage,
    success,
    verified,
    failed,
    warning:
      usage >= 90
        ? "Critical disk usage"
        : usage >= 80
          ? "Disk nearly full"
          : failed > success && failed > verified
            ? "Recovery job failed"
            : !success
              ? "No backup recorded"
              : Date.now() - Date.parse(success) > 8 * 86400000
                ? "Backup overdue"
                : "",
  };
}
