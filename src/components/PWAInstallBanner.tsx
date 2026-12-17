import React, { useState, useEffect } from 'react';
import { Download, Share2, PlusSquare, X } from 'lucide-react';
import { Modal } from './Modal';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSModal, setShowIOSModal] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice = /iphone|ipad|ipod/.test(ua);
    setIsIOS(isIOSDevice);

    const handleBeforePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsStandalone(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforePrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforePrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setIsStandalone(true);
      setDeferredPrompt(null);
    }
  };

  if (isStandalone || dismissed) {
    return null;
  }

  if (deferredPrompt) {
    return (
      <div className="p-3 bg-[#18181B] border border-[#27272A] rounded-2xl flex items-center justify-between shadow-lg animate-fade-in">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[var(--accent-soft)] flex items-center justify-center text-[var(--accent-primary)] shrink-0">
            <Download className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-zinc-100">Instala RepsFit en tu teléfono</p>
            <p className="text-[11px] text-zinc-400">Acceso offline y temporizador en segundo plano</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleInstallClick}
            className="px-3 py-1.5 text-xs font-bold rounded-lg transition"
            style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
          >
            Instalar
          </button>
          <button
            type="button"
            aria-label="Cerrar banner de instalación"
            onClick={() => setDismissed(true)}
            className="p-1 text-zinc-500 hover:text-zinc-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        <div className="p-3 bg-[#18181B] border border-[#27272A] rounded-2xl flex items-center justify-between shadow-md animate-fade-in">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-zinc-800 flex items-center justify-center text-zinc-300 shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-200">Instalar en pantalla de inicio (iOS)</p>
              <p className="text-[11px] text-zinc-400">Evita que Safari borre tus entrenamientos tras 7 días</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowIOSModal(true)}
              className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-zinc-800 text-zinc-200 hover:bg-zinc-700 transition"
            >
              Cómo instalar
            </button>
            <button
              type="button"
              aria-label="Cerrar banner iOS"
              onClick={() => setDismissed(true)}
              className="p-1 text-zinc-500 hover:text-zinc-300"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <Modal
          isOpen={showIOSModal}
          onClose={() => setShowIOSModal(false)}
          title="Instalar RepsFit en iPhone"
          maxWidthClass="max-w-sm"
        >
          <div className="space-y-3 text-xs text-zinc-300">
            <div className="flex items-start gap-2.5 bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800">
              <Share2 className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
              <span>1. En la barra inferior de Safari, presiona el botón <strong>Compartir</strong>.</span>
            </div>
            <div className="flex items-start gap-2.5 bg-zinc-900/60 p-2.5 rounded-lg border border-zinc-800">
              <PlusSquare className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>2. Desplaza hacia abajo y selecciona <strong>Agregar a pantalla de inicio</strong>.</span>
            </div>
            <p className="text-[11px] text-zinc-400 italic">
              Esto habilita el almacenamiento permanente en tu iPhone y elimina la barra del navegador.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="mt-2 w-full py-2.5 rounded-xl font-bold text-xs"
              style={{ backgroundColor: 'var(--accent-primary)', color: 'var(--accent-foreground)' }}
            >
              Entendido
            </button>
          </div>
        </Modal>
      </>
    );
  }

  return null;
};
