// Camera library for PakeLagi application
// Mengurus alur kamera real-time, pemotretan, dan penyimpanan URI foto

export {
  saveCapturedPhotoUri,
  restoreCapturedPhoto,
  getCapturedPhoto,
  getCapturedPhotoUri,
  getCapturedPhotoMimeType,
  getLatestCapturedPhotoUri,
  clearCapturedPhotoUri,
  type CapturedPhoto,
} from '@/lib/capturedPhotoStore';
