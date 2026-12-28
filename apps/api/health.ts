import { statfsSync, statSync } from "node:fs";

export function health(root = process.env.FIN_ROOT!) {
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
    backupFailure = timestamp("backup-failed"),
    restoreFailure = timestamp("verify-failed"),
    legacyFailure = timestamp("failed");
  const failed = [backupFailure, restoreFailure, legacyFailure].sort().at(-1)!;
  const warnings: string[] = [];
  if (usage >= 90) warnings.push("Critical disk usage");
  else if (usage >= 80) warnings.push("Disk nearly full");
  if (backupFailure > success) warnings.push("Backup failed");
  if (restoreFailure > verified) warnings.push("Restore verification failed");
  if (legacyFailure > success && legacyFailure > verified)
    warnings.push("Recovery job failed");
  if (!success) warnings.push("No backup recorded");
  else if (Date.now() - Date.parse(success) > 36 * 3600000)
    warnings.push("Backup overdue");
  const offsite = timestamp("offsite"),
    copyFailed = timestamp("offsite-failed");
  if (copyFailed > offsite) warnings.push("Off-site copy failed");
  const localOnly = !offsite && process.env.FIN_OFFSITE_DEFERRED === "true";
  if (
    !localOnly &&
    (!offsite || Date.now() - Date.parse(offsite) > 8 * 86400000)
  )
    warnings.push("Off-site copy unverified");
  if (!verified || Date.now() - Date.parse(verified) > 32 * 86400000)
    warnings.push("Restore drill due");
  return {
    offsite,
    localOnly,
    usage,
    success,
    verified,
    failed,
    warning: warnings.join(" · "),
  };
}
