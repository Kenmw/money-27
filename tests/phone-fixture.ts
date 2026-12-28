import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { createHash, createPublicKey, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { createServer as createSocket, type AddressInfo } from "node:net";
import { join } from "node:path";
import { expect, type APIRequestContext } from "@playwright/test";
import { period, today } from "../packages/domain/index.ts";
import type { State } from "../apps/web/model.ts";

const publicHost = "127.0.0.1";
const backend = "127.0.0.2";

// Keep the fictional example 12 days from month-end within the open period.
// Database session expiry and period locks continue using real server time.
export const clock = new Date(
  Date.parse(period(today()).end) - 12 * 86400000 + 10 * 3600000,
);

export async function withPhoneServer(
  run: (fixture: {
    origin: string;
    certificatePin: string;
    code: string;
    restart: () => Promise<void>;
    loseNextReplies: (until: Promise<void>) => void;
  }) => Promise<void>,
) {
  const root = mkdtempSync(join(tmpdir(), "fin-devices-"));
  const password = randomUUID();
  const env = { PATH: process.env.PATH, FIN_ROOT: root, HOST: backend };
  let db: string | undefined, app: ChildProcess | undefined;
  let proxy: ReturnType<typeof createServer> | undefined;
  const stop = async () => {
    if (app && app.exitCode === null && app.signalCode === null) {
      const done = once(app, "exit");
      app.kill();
      await done;
    }
  };
  try {
    execFileSync("sh", ["infra/install.sh"], { env });
    const key = join(root, "server.key"),
      cert = join(root, "server.crt");
    execFileSync(
      "openssl",
      [
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-days",
        "1",
        "-subj",
        "/CN=" + publicHost,
        "-addext",
        "subjectAltName=IP:" + publicHost,
        "-keyout",
        key,
        "-out",
        cert,
      ],
      { stdio: "ignore" },
    );
    // Get a free port from the host kernel. Rootless Docker's automatic port
    // allocator can select one still in use by a browser connection.
    const socket = createSocket().listen(0, publicHost);
    await once(socket, "listening");
    const endpoint = publicHost + ":" + (socket.address() as AddressInfo).port;
    await new Promise<void>((done) => socket.close(() => done()));

    // No inherited production database, media, backup or provider settings.
    db = execFileSync(
      "docker",
      [
        "run",
        "--rm",
        "-d",
        "-e",
        "POSTGRES_PASSWORD",
        "-p",
        endpoint + ":5432",
        "postgres:17-alpine",
      ],
      {
        env: { ...process.env, POSTGRES_PASSWORD: password },
        encoding: "utf8",
      },
    ).trim();
    await expect
      .poll(
        () => {
          try {
            execFileSync(
              "docker",
              ["exec", db!, "pg_isready", "-U", "postgres", "-h", "127.0.0.1"],
              { stdio: "ignore" },
            );
            return true;
          } catch {
            return false;
          }
        },
        { timeout: 30000 },
      )
      .toBe(true);

    // Terminate HTTPS on loopback in front of the real API. Simulate a
    // gateway losing a successful response without losing the committed row.
    let lost = 0;
    let hold: Promise<void> | undefined;
    proxy = createServer(
      { key: readFileSync(key), cert: readFileSync(cert) },
      (req, res) => {
        const upstream = request(
          {
            host: backend,
            port,
            method: req.method,
            path: req.url,
            headers: req.headers,
            agent: false,
          },
          async (response) => {
            if (hold && lost === 1 && req.url === "/api") {
              await hold;
              hold = undefined;
            }
            if (
              lost > 0 &&
              req.method === "POST" &&
              req.url === "/save" &&
              response.statusCode === 200
            ) {
              lost--;
              response.resume();
              res.writeHead(502).end();
              return;
            }
            res.writeHead(response.statusCode ?? 502, response.headers);
            response.pipe(res);
          },
        );
        upstream.on("error", () => res.writeHead(502).end());
        req.pipe(upstream);
      },
    );
    proxy.listen(0, publicHost);
    await once(proxy, "listening");
    const address = proxy.address();
    if (!address || typeof address === "string")
      throw Error("Missing loopback port");
    const port = address.port,
      origin = `https://${publicHost}:${port}`;
    const restart = async () => {
      await stop();
      app = spawn(
        process.execPath,
        ["tests/phone-api.ts", clock.toISOString()],
        {
          env: {
            ...env,
            ORIGIN: origin,
            DATABASE_URL: `postgres://postgres:${password}@${endpoint}/postgres`,
          },
          stdio: ["ignore", "ignore", "inherit"],
        },
      );
      await expect
        .poll(
          async () => {
            const r = await fetch(`http://${backend}:${port}/api`).catch(
              () => undefined,
            );
            return r?.ok;
          },
          { timeout: 20000 },
        )
        .toBe(true);
    };
    await restart();
    const certificatePin = createHash("sha256")
      .update(
        createPublicKey(readFileSync(cert)).export({
          type: "spki",
          format: "der",
        }),
      )
      .digest("base64");
    await run({
      origin,
      certificatePin,
      code: readFileSync(join(root, "config/setup"), "utf8").trim(),
      restart,
      loseNextReplies: (until) => {
        hold = until;
        lost = 2;
      },
    });
  } finally {
    proxy?.close();
    proxy?.closeAllConnections();
    await stop();
    try {
      if (db)
        execFileSync("docker", ["stop", "-t", "3", db], { stdio: "ignore" });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }
}

export async function seedBudget(
  api: APIRequestContext,
  origin: string,
  code: string,
) {
  const password = randomUUID();
  const headers = { Origin: origin, "X-Fin": "1" };
  const state = async (): Promise<State> =>
    (await api.get(origin + "/api")).json();
  const post = async (action: string, details: Record<string, string> = {}) => {
    const data = { id: randomUUID(), action, ...details };
    expect(
      (await api.post(origin + "/save", { headers, data })).status(),
      action,
    ).toBe(200);
  };
  expect(
    (
      await api.post(origin + "/auth", { headers, data: { code, password } })
    ).ok(),
  ).toBeTruthy();
  const cash = randomUUID(),
    bank = randomUUID(),
    savings = randomUUID();
  await post("account", {
    id: cash,
    kind: "Cash",
    name: "Cash wallet",
    opening: "74000",
  });
  await post("account", { id: bank, kind: "Bank", name: "Bank", opening: "0" });
  await post("account", {
    id: savings,
    kind: "Savings",
    name: "Savings",
    opening: "0",
  });
  for (const step of ["0", "1", "2"]) await post("next", { step });
  await post("plan", { annual: "18000000" });
  await post("finish");
  await post("income", { account: bank, line: "Salary", cost: "1500000" });
  await post("goal", {
    name: "Emergency fund",
    reserve: savings,
    target: "1000000",
    monthly: "270000",
    due: period(today(clock)).end,
  });
  await post("transfer", {
    account: bank,
    destination: savings,
    goal: "Emergency fund",
    cost: "270000",
  });
  for (const [category, planned, cost] of [
    ["Groceries", "180000", "163800"],
    ["Transport", "120000", "132400"],
    ["Investments", "300000", ""],
    ["Housing", "440000", "380000"],
    ["Family support", "460000", "104400"],
  ]) {
    await post("budget", {
      category,
      planned,
      fixed: category === "Housing" ? "on" : "",
    });
    if (cost) await post("expense", { account: bank, category, cost });
  }
  expect((await state()).stats).toMatchObject({
    days: 12,
    daily: "32450.00",
    left: "449400.00",
  });
  return { password, state };
}
