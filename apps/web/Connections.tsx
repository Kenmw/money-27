import { useState } from "react";
import type { State } from "./model.ts";
import { headers } from "./queue.ts";
import { Heading, Pair } from "./ui.tsx";
async function call(path: string, body: Record<string, string>) {
  const r = await fetch(path, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const result = await r.json();
  if (!r.ok)
    throw Error(
      r.status === 429
        ? "Too many requests. Please wait."
        : result.error ||
            "Verification failed. Check your details and try again.",
    );
  return result;
}
type Props = { s: State; refresh: () => Promise<void> };
export function Providers({ s, refresh }: Props) {
  const [name, select] = useState(
    s.provider?.name === "OpenAI" || s.allowedHost === "api.openai.com"
      ? "OpenAI"
      : "OpenRouter",
  );
  const [busy, wait] = useState(false),
    [note, status] = useState(""),
    [models, list] = useState<string[]>([]);
  const [model, receipt] = useState(""),
    [loan, document] = useState("");
  const old = s.provider;
  const reuse = old?.name === name;
  return (
    <div className="stack">
      <Heading title="AI provider" />
      {old ? (
        <>
          <Pair name="Active provider" value={old.name} />
          <Pair name="Receipt model" value={old.model} />
          <Pair name="Loan model" value={old.loan_model || old.model} />
          <Pair name="Processing attempts" value={old.requests} />
          <Pair name="Successful vision tests" value={old.tests} />
          <Pair
            name="Last verified"
            value={
              old.verified
                ? new Date(old.verified).toLocaleString("en-GB", {
                    timeZone: "Africa/Blantyre",
                  })
                : "Needs vision test"
            }
          />
        </>
      ) : (
        <p>
          {s.vision
            ? "Server settings active."
            : "Manual entry available. No saved key."}
        </p>
      )}
      <form
        className="fields"
        autoComplete="off"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const f = e.currentTarget;
          const activate = models.length > 0;
          if (
            activate &&
            !confirm(
              "Test each selected model with a fictional receipt and activate only if all pass? Provider charges may apply.",
            )
          )
            return;
          const key = String(new FormData(f).get("credential") || "");
          wait(true);
          status("");
          try {
            const result = await call("/ai", {
              name,
              action: activate ? "activate" : "list",
              key,
              model,
              loan,
            });
            if (activate) {
              f.reset();
              list([]);
              status("Vision verified. Settings saved.");
              await refresh();
            } else {
              const ids: string[] = result.models;
              list(ids);
              receipt(old && ids.includes(old.model) ? old.model : ids[0]);
              document(
                old && ids.includes(old.loan_model) ? old.loan_model : ids[0],
              );
            }
          } catch (e) {
            status(
              e instanceof Error
                ? e.message
                : "Provider unavailable. Active settings kept.",
            );
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Provider
          <select
            disabled={busy}
            value={name}
            onChange={(e) => {
              select(e.target.value);
              list([]);
              status("");
            }}
          >
            {(!s.allowedHost || s.allowedHost === "openrouter.ai") && (
              <option>OpenRouter</option>
            )}
            {(!s.allowedHost || s.allowedHost === "api.openai.com") && (
              <option>OpenAI</option>
            )}
          </select>
        </label>
        <label>
          API key
          <input
            key={name}
            type="password"
            autoComplete="off"
            name="credential"
            required={!reuse}
            disabled={busy}
            maxLength={512}
            placeholder={reuse ? "Saved · leave blank to keep" : ""}
            onChange={() => list([])}
          />
        </label>
        {models.length > 0 && (
          <>
            <p className="explanation">
              {models.length} candidates. Vision is confirmed by a test image
              before activation.
            </p>
            {["Receipt", "Loan"].map((v, n) => (
              <label key={v}>
                {v} model
                <select
                  value={n ? loan : model}
                  onChange={(e) => (n ? document : receipt)(e.target.value)}
                  disabled={busy}
                >
                  {models.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            ))}
          </>
        )}
        <button disabled={busy} className="primary">
          {busy
            ? "Checking…"
            : models.length
              ? "Test vision and activate"
              : "Load available models"}
        </button>
      </form>
      <p role="status">{note}</p>
      <p className="explanation">
        Only a document you explicitly choose to process is sent. Scans are
        suggestions. Check the details before posting.
      </p>
    </div>
  );
}
type Enrollment = { challenge: string; qr: string; manual: string };
export function RecoverySetup({ s, refresh }: Props) {
  const [data, set] = useState<Enrollment>(),
    [msg, say] = useState(""),
    [busy, wait] = useState(false);
  const gmail = (
    <label>
      Gmail app password
      <input
        type="password"
        name="gmail"
        autoComplete="off"
        required
        maxLength={24}
      />
    </label>
  );
  if (s.recoveryEnabled)
    return (
      <>
        <p>Recovery enabled · verified email and authenticator required.</p>
        {s.gmailEnabled && (
          <details>
            <summary>Replace Gmail app password</summary>
            <form
              className="fields"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget;
                wait(true);
                try {
                  await call("/recovery", {
                    ...(Object.fromEntries(new FormData(form)) as Record<
                      string,
                      string
                    >),
                    action: "replaceGmail",
                  });
                  say(
                    "New app password verified. You can revoke the previous one in Google.",
                  );
                } catch {
                  say(
                    "Check your passwords and a fresh authenticator code. Previous settings kept.",
                  );
                } finally {
                  form.reset();
                  wait(false);
                }
              }}
            >
              {gmail}
              <label>
                Current Fin password
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <Otp />
              <button className="button" disabled={busy}>
                Send test and replace
              </button>
              <p role="status">{msg}</p>
            </form>
          </details>
        )}
      </>
    );
  return (
    <form
      className="fields"
      key={data?.challenge || "start"}
      onSubmit={async (e) => {
        e.preventDefault();
        const b = Object.fromEntries(new FormData(e.currentTarget)) as Record<
          string,
          string
        >;
        wait(true);
        try {
          const result = await call("/recovery", {
            ...b,
            action: data ? "verify" : "enroll",
            challenge: data?.challenge || "",
          });
          if (!data) {
            set(result);
            say("");
          } else {
            set(undefined);
            say("Recovery activated");
            await refresh();
          }
        } catch {
          say(
            "Could not verify enrollment. Check delivery, password and codes.",
          );
        } finally {
          wait(false);
        }
      }}
    >
      <h3>Authenticator recovery</h3>
      {data ? (
        <>
          <p>
            Scan in Google Authenticator or add the setup key on this device.
            This secret is shown only during enrollment.
          </p>
          <img
            src={data.qr}
            width="215"
            alt="Authenticator enrollment QR code"
          />
          <details>
            <summary>Show setup key</summary>
            <code style={{ overflowWrap: "anywhere" }}>{data.manual}</code>
          </details>
          <label>
            Email verification code
            <input
              required
              name="pin"
              autoComplete="off"
              inputMode="numeric"
              pattern="[0-9]{8}"
            />
          </label>
          <Otp />
        </>
      ) : (
        <>
          <label>
            {s.mailReady ? "Recovery email" : "Recovery Gmail address"}
            <input type="email" name="email" autoComplete="email" required />
          </label>
          {!s.mailReady && (
            <>
              <p>
                Use a dedicated Gmail inbox with 2-Step Verification. Create a
                separate{" "}
                <a
                  href="https://myaccount.google.com/apppasswords"
                  target="_blank"
                  rel="noreferrer"
                >
                  Google app password
                </a>{" "}
                for this test site. Keep your normal Google password private.
              </p>
              {gmail}
              <p>
                Begin enrollment sends a code to this same address. Fin encrypts
                the app password for sending recovery links.
              </p>
            </>
          )}
          <label>
            Current Fin password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
        </>
      )}
      <button className="button" disabled={busy}>
        {data ? "Verify and activate" : "Begin enrollment"}
      </button>
      <p role="status">{msg}</p>
    </form>
  );
}
function Otp() {
  return (
    <label>
      Authenticator code
      <input
        name="otp"
        required
        inputMode="numeric"
        pattern="[0-9]{6}"
        autoComplete="one-time-code"
      />
    </label>
  );
}
const challenge = location.hash.match(/^#reset=([a-f0-9]{64})$/)?.[1];
if (challenge) history.replaceState(null, "", "/#/login/help");
export function Reset() {
  const [msg, say] = useState(""),
    [busy, wait] = useState(false);
  return (
    <form
      className="fields"
      onSubmit={async (e) => {
        e.preventDefault();
        wait(true);
        try {
          const data = Object.fromEntries(
            new FormData(e.currentTarget),
          ) as Record<string, string>;
          if (challenge) {
            await call("/recovery", { ...data, action: "reset", challenge });
            location.replace("/");
          } else {
            await call("/recovery", { action: "request" });
            say(
              "If recovery is enabled, check your verified mailbox for a 10-minute link.",
            );
          }
        } catch {
          say(
            "Unable to verify. Check the link, password and authenticator code.",
          );
        } finally {
          wait(false);
        }
      }}
    >
      {challenge ? (
        <>
          <Otp />
          <label>
            New password
            <input
              type="password"
              name="password"
              minLength={15}
              maxLength={256}
              required
              autoComplete="new-password"
            />
          </label>
        </>
      ) : (
        <p>
          Use your verified email and authenticator. If unavailable, use the
          private VM administrator reset. Keep this device’s storage intact for
          pending entries.
        </p>
      )}
      <button className="primary" disabled={busy}>
        {challenge ? "Reset password" : "Request recovery link"}
      </button>
      <p role="status">{msg}</p>
    </form>
  );
}
