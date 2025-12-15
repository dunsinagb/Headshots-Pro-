import React, { useState, useRef, useEffect } from 'react';
import { fileToBase64, generateHeadshot } from './services/gemini';
import { StyleOption, AppState, GeneratedImage, ToastMessage } from './types';
import { Button } from './components/Button';

// --- Constants ---
const STYLES: StyleOption[] = [
  {
    id: 'corporate',
    name: 'Corporate Grey',
    description: 'Professional studio lighting with a neutral grey backdrop.',
    promptModifier: 'a professional corporate headshot, wearing business formal attire (suit or blazer), neutral grey studio background, soft professional lighting, sharp focus, high quality',
    previewColor: 'bg-slate-200'
  },
  {
    id: 'modern_tech',
    name: 'Modern Tech',
    description: 'Casual yet professional vibe in a modern office setting.',
    promptModifier: 'a modern tech industry professional headshot, wearing smart casual attire (e.g., polo or clean shirt), blurred modern open-plan office background, bright and airy lighting',
    previewColor: 'bg-blue-100'
  },
  {
    id: 'outdoor',
    name: 'Outdoor Natural',
    description: 'Warm natural lighting with an urban or nature bokeh.',
    promptModifier: 'an outdoor professional headshot, natural sunlight, blurred city park or urban background (bokeh), warm tones, approachable and friendly expression, smart casual wear',
    previewColor: 'bg-green-100'
  },
  {
    id: 'studio_bw',
    name: 'Studio B&W',
    description: 'High-contrast black and white artistic portrait.',
    promptModifier: 'an artistic black and white professional headshot, dramatic studio lighting, high contrast, clean black or dark background, serious and compelling expression',
    previewColor: 'bg-stone-800'
  }
];

const INITIAL_PROMPT = "Transform this image into a professional headshot. Maintain the person's identity and facial features exactly, but improve lighting and background to match the style: ";

// --- Components ---

const Toast: React.FC<{ message: ToastMessage; onClose: () => void }> = ({ message, onClose }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 5000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const bgColors = {
    success: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    error: 'bg-red-50 text-red-800 border-red-200',
    info: 'bg-blue-50 text-blue-800 border-blue-200'
  };

  return (
    <div className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-lg border shadow-lg flex items-center gap-3 ${bgColors[message.type]} animate-fade-in-down`}>
      <span className="text-sm font-medium">{message.message}</span>
      <button onClick={onClose} className="text-current opacity-60 hover:opacity-100">✕</button>
    </div>
  );
};

const App: React.FC = () => {
  // --- State ---
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [sourceImage, setSourceImage] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<GeneratedImage | null>(null);
  const [selectedStyle, setSelectedStyle] = useState<StyleOption | null>(null);
  const [customPrompt, setCustomPrompt] = useState('');
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  
  // Ref for file input
  const fileInputRef = useRef<HTMLInputElement>(null);

  // --- Helpers ---
  const addToast = (type: ToastMessage['type'], message: string) => {
    const id = Math.random().toString(36).substring(7);
    setToasts(prev => [...prev, { id, type, message }]);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      addToast('error', 'Please upload a valid image file (JPG, PNG).');
      return;
    }

    try {
      setAppState(AppState.UPLOADING);
      const base64 = await fileToBase64(file);
      // For this app, we keep the raw base64 data for the API
      setSourceImage(base64);
      setAppState(AppState.IDLE);
      addToast('success', 'Image uploaded successfully!');
    } catch (err) {
      console.error(err);
      addToast('error', 'Failed to read image file.');
      setAppState(AppState.IDLE);
    }
  };

  const handleGenerate = async (style: StyleOption) => {
    if (!sourceImage) return;
    
    setSelectedStyle(style);
    setAppState(AppState.GENERATING);
    
    // Construct prompt
    const fullPrompt = `${INITIAL_PROMPT} ${style.promptModifier}`;

    try {
      const resultDataUrl = await generateHeadshot(sourceImage, fullPrompt);
      
      setGeneratedImage({
        id: Date.now().toString(),
        dataUrl: resultDataUrl,
        promptUsed: fullPrompt,
        timestamp: Date.now()
      });
      setAppState(AppState.REVIEW);
    } catch (err: any) {
      console.error(err);
      addToast('error', err.message || 'Generation failed.');
      setAppState(AppState.IDLE);
    }
  };

  const handleCustomEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPrompt.trim() || !generatedImage) return;

    setAppState(AppState.GENERATING);
    
    try {
      // Use the LATEST generated image as the base for the edit to allow iterative refinement
      // Extract base64 from dataUrl
      const currentBase64 = generatedImage.dataUrl.split(',')[1];
      
      const fullPrompt = `Edit this image: ${customPrompt}. Maintain the professional headshot style/quality.`;
      
      const resultDataUrl = await generateHeadshot(currentBase64, fullPrompt);

      setGeneratedImage({
        id: Date.now().toString(),
        dataUrl: resultDataUrl,
        promptUsed: fullPrompt,
        timestamp: Date.now()
      });
      setCustomPrompt('');
      setAppState(AppState.REVIEW);
    } catch (err: any) {
      console.error(err);
      addToast('error', err.message || 'Edit failed.');
      setAppState(AppState.REVIEW);
    }
  };

  const handleReset = () => {
    setGeneratedImage(null);
    setAppState(AppState.IDLE);
    setCustomPrompt('');
    setSelectedStyle(null);
  };

  // --- Renders ---

  return (
    <div className="min-h-screen flex flex-col font-sans text-slate-900 bg-slate-50">
      {/* Toast Container */}
      <div className="fixed top-0 right-0 p-4 z-50 pointer-events-none">
        <div className="flex flex-col gap-2 pointer-events-auto">
          {toasts.map(t => (
            <Toast key={t.id} message={t} onClose={() => removeToast(t.id)} />
          ))}
        </div>
      </div>

      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white font-bold text-lg">
              AI
            </div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Headshot Pro</h1>
          </div>
          <a href="#" className="text-sm font-medium text-slate-500 hover:text-indigo-600 transition-colors">
            Powered by Gemini 2.5 Flash
          </a>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full">
        
        {/* Intro / Empty State */}
        {!sourceImage && (
          <div className="max-w-xl mx-auto text-center mt-12 sm:mt-20">
            <h2 className="text-4xl font-extrabold text-slate-900 mb-6 tracking-tight">
              Professional Headshots <br/>
              <span className="text-indigo-600">from Casual Selfies</span>
            </h2>
            <p className="text-lg text-slate-600 mb-10 leading-relaxed">
              Upload a selfie and let our AI transform it into a studio-quality professional profile picture in seconds. Perfect for LinkedIn, resumes, and company profiles.
            </p>
            
            <div 
              className="border-2 border-dashed border-indigo-200 rounded-2xl p-12 bg-indigo-50 hover:bg-indigo-100/50 hover:border-indigo-400 transition-all cursor-pointer group"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="flex flex-col items-center justify-center">
                <svg className="w-16 h-16 text-indigo-400 mb-4 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span className="text-indigo-900 font-semibold text-lg mb-2">Click to Upload Selfie</span>
                <span className="text-indigo-600/70 text-sm">Supports JPG, PNG</span>
              </div>
            </div>
            <input 
              type="file" 
              ref={fileInputRef} 
              className="hidden" 
              accept="image/*"
              onChange={handleFileUpload} 
            />
          </div>
        )}

        {/* Workspace (Visible after upload) */}
        {sourceImage && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 h-full">
            
            {/* Left Panel: Controls & Style Selection */}
            <div className="lg:col-span-4 flex flex-col gap-6">
              
              {/* Source Image Thumbnail */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider">Original</h3>
                  <button 
                    onClick={() => {
                      setSourceImage(null);
                      setGeneratedImage(null);
                      setSelectedStyle(null);
                    }}
                    className="text-xs text-red-600 hover:text-red-700 font-medium"
                  >
                    Clear & Start Over
                  </button>
                </div>
                <div className="aspect-square rounded-lg overflow-hidden bg-slate-100 relative">
                  <img 
                    src={`data:image/jpeg;base64,${sourceImage}`} 
                    alt="Source" 
                    className="w-full h-full object-cover" 
                  />
                </div>
              </div>

              {/* Style Selector */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm flex-1">
                <h3 className="text-sm font-semibold text-slate-900 uppercase tracking-wider mb-4">Select Style</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3">
                  {STYLES.map(style => (
                    <button
                      key={style.id}
                      onClick={() => handleGenerate(style)}
                      disabled={appState === AppState.GENERATING}
                      className={`flex items-start gap-4 p-3 rounded-lg border transition-all text-left group
                        ${selectedStyle?.id === style.id 
                          ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600' 
                          : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'
                        }
                      `}
                    >
                      <div className={`w-12 h-12 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${style.previewColor} text-slate-600 group-hover:scale-105 transition-transform`}>
                         {style.name.substring(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-semibold text-slate-900">{style.name}</div>
                        <div className="text-xs text-slate-500 mt-0.5 leading-snug">{style.description}</div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Panel: Result & Refinement */}
            <div className="lg:col-span-8">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden min-h-[500px] flex flex-col h-full">
                
                {/* Result Display Area */}
                <div className="flex-1 bg-slate-100 relative flex items-center justify-center p-6 sm:p-10">
                  {appState === AppState.GENERATING ? (
                    <div className="flex flex-col items-center justify-center text-indigo-600 animate-pulse">
                      <div className="w-16 h-16 border-4 border-current border-t-transparent rounded-full animate-spin mb-4"></div>
                      <p className="font-medium text-lg">Generating professional shot...</p>
                      <p className="text-sm opacity-70 mt-1">This uses complex AI, please wait.</p>
                    </div>
                  ) : generatedImage ? (
                    <div className="relative w-full max-w-lg aspect-square shadow-2xl rounded-lg overflow-hidden group">
                      <img 
                        src={generatedImage.dataUrl} 
                        alt="Generated Headshot" 
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                         <a 
                           href={generatedImage.dataUrl} 
                           download={`headshot-pro-${generatedImage.id}.png`}
                           className="bg-white/90 backdrop-blur text-slate-800 px-4 py-2 rounded-full font-medium shadow-lg hover:bg-white text-sm flex items-center gap-2"
                         >
                           <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                           Download
                         </a>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-slate-400">
                      <svg className="w-20 h-20 mx-auto mb-4 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <p className="text-lg font-medium">Select a style to generate</p>
                    </div>
                  )}
                </div>

                {/* Edit Controls (Bottom Bar) */}
                {generatedImage && (
                  <div className="border-t border-slate-200 bg-white p-4 sm:p-6">
                    <h4 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                      <span className="bg-indigo-100 text-indigo-700 p-1 rounded">AI Edit</span>
                      Refine Result
                    </h4>
                    <form onSubmit={handleCustomEdit} className="flex gap-2">
                      <input
                        type="text"
                        value={customPrompt}
                        onChange={(e) => setCustomPrompt(e.target.value)}
                        placeholder='Type edits like "Add a retro filter" or "Make me smile more"'
                        className="flex-1 rounded-lg border-slate-300 shadow-sm focus:border-indigo-500 focus:ring-indigo-500 text-sm py-2.5 px-4"
                        disabled={appState === AppState.GENERATING}
                      />
                      <Button 
                        type="submit" 
                        isLoading={appState === AppState.GENERATING}
                        disabled={!customPrompt.trim()}
                      >
                        Apply
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleReset}
                        disabled={appState === AppState.GENERATING}
                      >
                         Restart
                      </Button>
                    </form>
                    <p className="text-xs text-slate-500 mt-2">
                      Tip: Be specific. "Remove the person in the background" or "Brighter lighting".
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default App;
