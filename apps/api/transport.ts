import { resolve4 } from "node:dns/promises";
import { request } from "node:https";
import { BlockList } from "node:net";
const hosts: Record<string, string> = {
  OpenRouter: "openrouter.ai",
  OpenAI: "api.openai.com",
};
export class ProviderError extends Error {}
export function endpoints(name: string) {
  const host = hosts[name];
  if (
    !Object.hasOwn(hosts, name) ||
    (process.env.VISION_HOST && host !== process.env.VISION_HOST)
  )
    throw new ProviderError("Provider unavailable on this installation.");
  const base = "https://" + host + (name === "OpenRouter" ? "/api/v1" : "/v1");
  return {
    chat: base + "/chat/completions",
    models: base + (name === "OpenRouter" ? "/models/user" : "/models"),
  };
}
const blocked = new BlockList();
for (const subnet of [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/3",
]) {
  const [base, n] = subnet.split("/");
  blocked.addSubnet(base, Number(n));
}
export const publicIP = (ip: string) => !blocked.check(ip);
export async function exchange(
  url: string,
  key: string,
  body?: object,
): Promise<unknown> {
  const parsed = new URL(url);
  const name = Object.keys(hosts).find((n) => hosts[n] === parsed.hostname);
  if (!name || url !== (body ? endpoints(name).chat : endpoints(name).models))
    throw new ProviderError("Unapproved endpoint.");
  if (!/^[!-~]{8,512}$/.test(key))
    throw new ProviderError("Check the API key.");
  const signal = AbortSignal.timeout(30000);
  const addresses = await resolve4(parsed.hostname);
  if (!addresses.length || addresses.some((ip) => !publicIP(ip)))
    throw new ProviderError("Provider address rejected.");
  return new Promise((resolve, reject) => {
    const req = request(
      parsed,
      {
        method: body ? "POST" : "GET",
        agent: false,
        family: 4,
        lookup: (_host, _opts, cb) => cb(null, addresses[0], 4),
        signal,
        headers: {
          Authorization: "Bearer " + key,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
      },
      (res) => {
        const code = res.statusCode;
        if (code !== 200) {
          res.destroy();
          reject(
            new ProviderError(
              code === 401 || code === 403
                ? "Key or model access denied."
                : code === 402
                  ? "Insufficient provider credit."
                  : code === 429
                    ? "Provider rate limit. Try later."
                    : "Provider rejected the request.",
            ),
          );
          return;
        }
        const chunks: Buffer[] = [];
        let bytes = 0;
        res.on("error", reject);
        res.on("data", (c: Buffer) => {
          bytes += c.length;
          if (bytes > (body ? 128000 : 8000000)) res.destroy(new Error());
          else chunks.push(c);
        });
        res.on("end", () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString()));
          } catch {
            reject(new ProviderError("Invalid provider response."));
          }
        });
      },
    );
    req.on("error", reject);
    req.end(body ? JSON.stringify(body) : undefined);
  });
}
export function responseText(result: unknown) {
  const text = (result as { choices?: { message?: { content?: unknown } }[] })
    ?.choices?.[0]?.message?.content;
  if (typeof text !== "string")
    throw new ProviderError("The model did not return text.");
  return text.trim();
}
