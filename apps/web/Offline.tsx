import { useState } from "react";
import { queue, resolve, type Pending } from "./queue.ts";
import {
  Heading,
  Link,
  Blank,
  Pair,
  Choice,
  SymbolIcon,
  Dialog,
  go,
  back,
} from "./ui.tsx";
import type { State } from "./model.ts";
import { full } from "./finance.ts";

export function InstallHelp() {
  const installed =
    matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in navigator && navigator.standalone === true);
  return (
    <section className="card">
      <Heading title="Install and check" />
      <Pair
        name="Launch mode"
        value={installed ? "Installed web app" : "Browser"}
      />
      <Pair
        name="Offline shell"
        value={
          navigator.serviceWorker?.controller
            ? "Active"
            : "Open online and reload"
        }
      />
      <h3 className="subheading">iPhone 13 · Safari</h3>
      <p className="explanation">
        Open this HTTPS address. Tap Share, Add to Home Screen, then enable Open
        as Web App if offered. Tap Add and launch Fin from its icon.
      </p>
      <h3 className="subheading">Redmi 12C · Chrome</h3>
      <p className="explanation">
        From the three-dot menu choose Add to Home screen, then Install. A
        shortcut may still open a browser tab. Open the icon and check the
        launch mode above.
      </p>
      <h3 className="subheading">On each phone</h3>
      <p className="explanation">
        Sign in online and check your accounts and categories. Test offline
        launch before travelling. Reopen online to send your entries. Keep a
        passcode on this device. Browsers can clear local storage and remove
        unsent photos or purchases.
      </p>
    </section>
  );
}
type Props = {
  s: State;
  route: string[];
  waiting: Pending[];
  last: string;
  retry: () => Promise<void>;
  refresh: () => Promise<void>;
  offline: boolean;
  storage: boolean;
};
function Summary({
  s,
  data,
  title,
}: {
  s: State;
  data: Record<string, string>;
  title: string;
}) {
  const account = s.accounts.find((a) => a.id === data.account);
  return (
    <div className="highlight">
      <b>{title}</b>
      <p>{data.memo || data.category || data.action}</p>
      <p>
        {data.date} · {account?.name}
      </p>
      <p>
        {data.currency || "MWK"} {data.cost}
      </p>
      {data.split && (
        <p>
          {data.second} · {full(data.split)}
        </p>
      )}
    </div>
  );
}
const label = (v: Pending) =>
  v.posted || v.photoFailed
    ? "Photo pending"
    : v.previous
      ? "Conflicting entry"
      : v.failure
        ? "Needs attention"
        : "Pending expense";
export function Offline({
  s,
  route,
  waiting,
  last,
  retry,
  refresh,
  offline,
  storage,
}: Props) {
  const [working, lock] = useState(false),
    [err, error] = useState("");
  const item = waiting.find((v) => v.id === route[1]);
  async function run(fn: () => Promise<void>) {
    if (working) return;
    lock(true);
    error("");
    try {
      await fn();
    } catch {
      error("Could not update this device. Check storage and connectivity.");
    } finally {
      lock(false);
    }
  }
  return (
    <div className="grid">
      {route[1] === "install" && <InstallHelp />}
      <section className="card">
        <Heading title="Sync on this device">
          <button
            className="button compact"
            disabled={working}
            onClick={() => run(retry)}
          >
            Retry
          </button>
        </Heading>
        <Pair name="Connection" value={offline ? "Offline" : "Online"} />
        <Pair name="Last server refresh" value={last || "Waiting"} />
        <Pair
          name="Local storage"
          value={storage ? "Ready" : "Check browser permissions"}
        />
        {err && <p role="alert">{err}</p>}
        {waiting.map((v) => {
          const data = JSON.parse(v.body);
          return (
            <Choice
              key={v.id}
              name={label(v)}
              detail={[
                data.date,
                data.category,
                data.cost,
                data.currency || "MWK",
              ].join(" · ")}
              onClick={() =>
                go("sync/" + v.id + (v.previous ? "/conflict" : ""))
              }
            >
              <SymbolIcon
                name={v.previous ? "TriangleAlert" : "RotateCcw"}
                tone="gold"
              />
            </Choice>
          );
        })}
        {!waiting.length && (
          <Blank>
            {storage
              ? "No pending entries on this device."
              : "Local entries could not be read."}
          </Blank>
        )}
        <p className="explanation">
          Unsent entries are held on this device only. Check the other phone
          separately. Keep Fin open and online while syncing. If your session
          expires, sign back in to continue.
        </p>
        {route[1] === "install" ? (
          <Link to="sync">Back to Sync</Link>
        ) : (
          <Link to="sync/install">Installation help</Link>
        )}
      </section>
      {route[1] !== "install" && <InstallHelp />}
      {item && (
        <Dialog title={label(item)} close={() => back("sync")}>
          <div className="fields">
            {item.previous && (
              <Summary title="Server" data={item.previous} s={s} />
            )}
            <Summary title="This device" data={JSON.parse(item.body)} s={s} />
            {item.failure && <p className="negative">{item.failure}</p>}
            {err && <p role="alert">{err}</p>}
            {(item.posted || item.photoFailed) && (
              <>
                <p>The expense is posted. Only the photo needs uploading.</p>
                <Link to={"activity/" + item.id}>Check Activity</Link>
                <label>
                  Replace pending photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const photo = e.target.files?.[0];
                      if (photo && photo.size && photo.size <= 12000000)
                        void run(async () => {
                          await queue({ ...item, photo });
                          await refresh();
                        });
                      else error("Choose an image under 12 MB.");
                    }}
                  />
                </label>
              </>
            )}
            {item.previous ? (
              <button
                disabled={working}
                className="button"
                onClick={() => {
                  if (
                    confirm(
                      "Post this as a separate expense? Both entries will remain.",
                    )
                  )
                    void run(async () => {
                      await resolve(item, true);
                      await retry();
                      go("sync", true);
                    });
                }}
              >
                Post device copy separately
              </button>
            ) : (
              <button
                disabled={working}
                className="primary"
                onClick={() =>
                  run(async () => {
                    await retry();
                    go("sync", true);
                  })
                }
              >
                Retry
              </button>
            )}
            <button
              className="button negative"
              disabled={working}
              onClick={() => {
                if (
                  confirm(
                    "Remove the unsent copy and its photo from this device? Posted entries are unchanged.",
                  )
                )
                  void run(async () => {
                    await resolve(item);
                    await refresh();
                    go("sync", true);
                  });
              }}
            >
              {item.previous ? "Keep server entry" : "Discard local copy"}
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
