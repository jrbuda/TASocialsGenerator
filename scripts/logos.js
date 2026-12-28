const LOGO_PROXY = "./logo-proxy/";
const filePromises = new WeakMap();
const urlPromises = new Map();

function readFile(file) {
  if (filePromises.has(file)) return filePromises.get(file);
  const result = new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error(`Unable to read ${file.name || "the logo"}.`));
    reader.readAsDataURL(file);
  });
  filePromises.set(file, result);
  return result;
}

export function isImageFile(file) {
  return Boolean(file && (file.type.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/i.test(file.name)));
}

function makeProxyUrl(url) {
  try {
    const original = new URL(url, location.href);
    if (!["https:", "http:"].includes(original.protocol)) return null;
    // This exact path is expected by the already-deployed allowlisted proxy.
    // The application does not provide a server-side proxy itself.
    return new URL(LOGO_PROXY + original.host + original.pathname + original.search, location.href).href;
  } catch {
    return null;
  }
}

async function fetchLogo(url, displayedUrl) {
  let response;
  try {
    response = await fetch(url, { mode: "cors", signal: AbortSignal.timeout(10000) });
  } catch {
    throw new Error(`Cannot fetch logo from ${displayedUrl} (possibly CORS).`);
  }
  if (!response.ok) throw new Error(`Logo request returned HTTP ${response.status}: ${displayedUrl}`);
  const blob = await response.blob();
  if (!blob.type.toLowerCase().startsWith("image/")) {
    throw new Error(`The logo URL returned ${blob.type || "an unknown content type"}, not an image.`);
  }
  return readFile(new File([blob], "downloaded-logo", { type: blob.type }));
}

async function logoFromUrl(url) {
  if (urlPromises.has(url)) return urlPromises.get(url);
  const pending = (async () => {
    const original = new URL(url, location.href);
    if (original.origin === "https://thearchiveslol.com") {
      try {
        return await fetchLogo(makeProxyUrl(url), url);
      } catch (error) {
        const collapsed = url.replace(/(?<!\/)_{2,}/g, "_");
        if (collapsed === url) throw error;
        return fetchLogo(makeProxyUrl(collapsed), url);
      }
    }
    try {
      return await fetchLogo(url, url);
    } catch (directError) {
      const fallbackUrl = makeProxyUrl(url);
      if (!fallbackUrl) throw directError;
      try {
        return await fetchLogo(fallbackUrl, url);
      } catch (proxyError) {
        if (/HTTP 403/.test(proxyError.message)) {
          const host = new URL(url, location.href).host;
          throw new Error(`The logo host ${host} is not allowed by this site's proxy. Upload the image instead.`);
        }
        throw new Error(`${directError.message} Proxy retry failed: ${proxyError.message}`);
      }
    }
  })();
  urlPromises.set(url, pending);
  try {
    return await pending;
  } catch (error) {
    urlPromises.delete(url);
    throw error;
  }
}

export function placeholderLogo() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 300;
  const context = canvas.getContext("2d");
  context.fillStyle = "#303030";
  context.beginPath();
  context.arc(150, 150, 130, 0, 2 * Math.PI);
  context.fill();
  context.fillStyle = "#ddd";
  context.font = "bold 100px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("?", 150, 150);
  return canvas.toDataURL("image/png");
}

export async function getTeamLogo(label, team, warnings) {
  const { file, url, fallback } = team;
  if (file) return readFile(file);
  if (url) {
    try {
      return await logoFromUrl(url);
    } catch (error) {
      const original = new URL(url, location.href);
      if (original.origin !== "https://thearchiveslol.com" || !original.pathname.startsWith("/icons/")) throw error;
      warnings.push(`${label} unavailable. Using a placeholder; upload a replacement.`);
      return placeholderLogo();
    }
  }
  return fallback;
}

export function droppedImageUrl(dataTransfer) {
  const html = dataTransfer.getData("text/html");
  if (html) {
    const image = new DOMParser().parseFromString(html, "text/html").querySelector("img[src]");
    if (image?.src) return image.src;
  }
  const uri = dataTransfer.getData("text/uri-list").split("\n").find(item => item.trim() && !item.startsWith("#"));
  return uri || dataTransfer.getData("text/plain");
}
