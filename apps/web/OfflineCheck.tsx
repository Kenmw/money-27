import { useEffect, useRef, useState } from "react";
import { readChoices } from "./privateStore.ts";
import type { Options } from "./Quick.tsx";
import { Pair } from "./ui.tsx";

// Ask the controlling worker about its own build. Another tab can still
// have a previous build installed or a new worker waiting to activate.
function checkFiles(worker: ServiceWorker, repair: boolean): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const done = (value?: boolean) => {
      clearTimeout(timer);
      port1.close();
      if (value === undefined)
        reject(new Error("No response from the offline cache"));
      else resolve(value);
    };
    const timer = window.setTimeout(() => done(), repair ? 15000 : 3000);
    port1.onmessage = (e) => done(e.data === true);
    port1.onmessageerror = () => done();
    worker.postMessage(repair ? "fin-repair-shell" : "fin-check-shell", [
      port2,
    ]);
  });
}

type Readiness =
  | "checking"
  | "ready"
  | "unsupported"
  | "inactive"
  | "incomplete"
  | "storage"
  | "choices";
const feedback: Record<Readiness, string> = {
  checking: "Checking…",
  ready: "Ready on this device",
  unsupported: "Open Fin over HTTPS in Safari or Chrome.",
  inactive:
    "Reconnect, close all Fin windows and reopen the app to finish installation.",
  incomplete:
    "Offline files are missing. Reconnect and repair them before going offline.",
  storage:
    "Check browser storage permissions and free space before saving purchases.",
  choices:
    "Go online and refresh Sync to save your account and category lists.",
};

async function checkOffline(
  storage: boolean,
  repair: boolean,
): Promise<Readiness> {
  if (!("serviceWorker" in navigator)) return "unsupported";
  try {
    const worker = navigator.serviceWorker.controller;
    if (!worker) return "inactive";
    if (!(await checkFiles(worker, repair))) return "incomplete";
  } catch {
    return "inactive";
  }
  if (!storage) return "storage";
  try {
    const options = await readChoices<Options>();
    if (!options?.accounts?.length || !options?.categories?.length)
      return "choices";
  } catch {
    return "storage";
  }
  return "ready";
}

export function OfflineCheck({
  storage,
  offline,
  busy,
}: {
  storage: boolean;
  offline: boolean;
  busy: boolean;
}) {
  const [state, change] = useState<Readiness>("checking");
  const [attempt, request] = useState(0);
  const repair = useRef(false);
  useEffect(() => {
    if (busy) return;
    let current = true;
    const run = () => {
      change("checking");
      const fix = repair.current;
      repair.current = false;
      void checkOffline(storage, fix).then((result) => {
        if (current) change(result);
      });
    };
    run();
    let workers: ServiceWorkerContainer | undefined;
    try {
      workers = navigator.serviceWorker;
      workers?.addEventListener("controllerchange", run);
    } catch {
      // Some private browsing contexts deny even the serviceWorker getter.
    }
    return () => {
      current = false;
      workers?.removeEventListener("controllerchange", run);
    };
  }, [storage, offline, busy, attempt]);
  const incomplete = state === "incomplete";
  return (
    <>
      <Pair
        name="Offline entry"
        value={
          <span role="status" className={state === "ready" ? "positive" : ""}>
            {state === "ready" || state === "checking"
              ? feedback[state]
              : "Not ready"}
          </span>
        }
      />
      {state !== "ready" && state !== "checking" && (
        <p className="explanation">{feedback[state]}</p>
      )}
      <button
        className="button wide"
        disabled={busy || state === "checking" || (incomplete && offline)}
        onClick={() => {
          repair.current = incomplete;
          request((n) => n + 1);
        }}
      >
        {incomplete ? "Repair offline files" : "Check again"}
      </button>
    </>
  );
}
