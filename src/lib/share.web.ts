export async function saveText(name: string, text: string, mime: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: mime })); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function clearCopies() {}
export async function shareText(message: string): Promise<string> { await navigator.clipboard.writeText(message); return 'Copied. Paste it anywhere, or into Import on another device.'; }
