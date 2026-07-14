export function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '?';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** 드롭다운용: `[46.7 MB]` */
export function formatSizeTag(bytes) {
  const label = formatBytes(bytes);
  return label === '?' ? '[?]' : `[${label}]`;
}
