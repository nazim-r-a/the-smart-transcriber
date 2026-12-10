export async function compressAudioFile(file: File, onStatus?: (msg: string) => void): Promise<File> {
  onStatus?.('تجهيز الملف الصوتي لعملية التفريغ...');
  return file;
}
