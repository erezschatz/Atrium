// Domo's own API, under /api/ on this origin.

const ask = async (route, options) => {
  const response = await fetch(`/api/${route}`, options);
  if (response.status === 401 && response.headers.has("x-atrium-login-required")) {
    // The session has ended. Atrium answers the page itself with the login.
    location.reload();
    throw new Error("Not logged in");
  }
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error ?? `HTTP ${response.status}`);
  }
  return data;
};

const send = (method) => (route, body) =>
  ask(route, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

export const api = {
  get: (route, params = {}) => ask(`${route}?${new URLSearchParams(params)}`),
  post: send("POST"),
  put: send("PUT"),
};
