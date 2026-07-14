const BASE = import.meta.env.BASE_URL;

/** Vite base 경로를 반영한 정적 자산 URL (dev / build / preview 공통) */
export function assetUrl(path) {
  const clean = String(path).replace(/^\//, '');
  return `${BASE}${clean}`;
}
