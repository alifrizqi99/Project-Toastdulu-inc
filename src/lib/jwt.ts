export const SESSION_COOKIE_NAME = "toast_inc_session";
export const SESSION_EXPIRATION_SECONDS = 7 * 24 * 60 * 60; // 7 days

const getSecretKey = () => {
  return (
    process.env.NEXTAUTH_SECRET ||
    "toast-inc-super-secret-key-change-in-production-2026"
  );
};

async function getCryptoKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    "raw",
    enc.encode(getSecretKey()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function base64UrlToBytes(base64Url: string): Uint8Array {
  let base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
  while (base64.length % 4) {
    base64 += "=";
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function stringToBase64Url(str: string): string {
  const enc = new TextEncoder();
  return bytesToBase64Url(enc.encode(str));
}

function base64UrlToString(base64Url: string): string {
  const bytes = base64UrlToBytes(base64Url);
  return new TextDecoder().decode(bytes);
}

/**
 * Sign JWT token with HMAC-SHA256 (Compatible with Node.js & Edge Runtime)
 */
export async function signToken(
  payload: Record<string, unknown>,
  expiresInSeconds: number = SESSION_EXPIRATION_SECONDS
): Promise<string> {
  const header = { alg: "HS256", typ: "JWT" };
  const exp = Math.floor(Date.now() / 1000) + expiresInSeconds;
  const iat = Math.floor(Date.now() / 1000);
  const fullPayload = { ...payload, iat, exp };

  const encodedHeader = stringToBase64Url(JSON.stringify(header));
  const encodedPayload = stringToBase64Url(JSON.stringify(fullPayload));
  const data = new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`);

  const key = await getCryptoKey();
  const signature = await crypto.subtle.sign("HMAC", key, data);
  const encodedSignature = bytesToBase64Url(new Uint8Array(signature));

  return `${encodedHeader}.${encodedPayload}.${encodedSignature}`;
}

/**
 * Verify JWT token with HMAC-SHA256 (Compatible with Node.js & Edge Runtime)
 */
export async function verifyToken<T = Record<string, unknown>>(
  token: string
): Promise<T | null> {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, signatureB64] = parts;

    const data = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
    const signatureBytes = base64UrlToBytes(signatureB64);

    const key = await getCryptoKey();
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes as unknown as BufferSource,
      data as unknown as BufferSource
    );
    if (!isValid) return null;

    const payloadJson = base64UrlToString(payloadB64);
    const payload = JSON.parse(payloadJson) as { exp?: number } & T;

    if (payload.exp && Math.floor(Date.now() / 1000) > payload.exp) {
      return null;
    }

    return payload as T;
  } catch {
    return null;
  }
}
