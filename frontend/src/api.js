import axios from "axios";

const client = axios.create({
  baseURL: "/api",
  timeout: 10000,
  withCredentials: true,
});

let csrfToken;
let csrfPromise;

function readCsrfCookie() {
  const cookie = document.cookie
    .split(";")
    .map((value) => value.trim())
    .find((value) => value.startsWith("XSRF-TOKEN="));

  if (!cookie) {
    throw new Error("The server did not set the CSRF cookie.");
  }

  return decodeURIComponent(cookie.slice("XSRF-TOKEN=".length));
}

export async function initializeCsrf() {
  if (!csrfPromise) {
    csrfPromise = client.get("/auth/csrf")
      .then(() => {
        csrfToken = readCsrfCookie();
      })
      .catch((error) => {
        csrfPromise = undefined;
        throw error;
      });
  }
  await csrfPromise;
}

client.interceptors.request.use(async (config) => {
  if (config.method && !["get", "head", "options"].includes(config.method.toLowerCase())) {
    await initializeCsrf();
    config.headers["X-XSRF-TOKEN"] = csrfToken;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;
    const isWriteRequest = config?.method
      && !["get", "head", "options"].includes(config.method.toLowerCase());

    if (error.response?.status !== 403 || !isWriteRequest || config._csrfRetried) {
      return Promise.reject(error);
    }

    config._csrfRetried = true;
    csrfToken = undefined;
    csrfPromise = undefined;
    await initializeCsrf();
    return client(config);
  },
);

export default client;
