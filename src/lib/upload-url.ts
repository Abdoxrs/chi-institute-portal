export function getUploadDownloadUrl(fileUrl: string): string {
  return `/api/files/download?path=${encodeURIComponent(fileUrl)}`;
}
