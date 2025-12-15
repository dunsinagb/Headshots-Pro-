export interface StyleOption {
  id: string;
  name: string;
  description: string;
  promptModifier: string;
  previewColor: string;
}

export interface GeneratedImage {
  id: string;
  dataUrl: string; // Base64
  promptUsed: string;
  timestamp: number;
}

export enum AppState {
  IDLE = 'IDLE',
  UPLOADING = 'UPLOADING',
  GENERATING = 'GENERATING',
  REVIEW = 'REVIEW',
  ERROR = 'ERROR'
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}
