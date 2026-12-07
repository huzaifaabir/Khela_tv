import api from '../services/api.js';
export async function uploadFile(file, onProgress) {
  const fd = new FormData();
  fd.append('file', file, file.name || 'pasted-image.png');
  const { data } = await api.post('/admin/upload', fd, { onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)) });
  return data;
}
