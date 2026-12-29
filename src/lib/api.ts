export async function api<T = unknown>(
  action: string,
  body: object = {},
): Promise<T> {
  const response = await fetch("/api/" + action, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => {
    throw Error("Mailbox unreachable. Please try again.");
  });
  if (!response.ok) throw Error(data.error ?? "Request failed.");
  return data;
}
