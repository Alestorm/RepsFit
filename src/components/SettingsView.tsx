import React, { useState } from 'react';
import {
  Palette,
  Scale,
  HardDrive,
  Download,
  Upload,
  Check,
  Volume2,
  Vibrate,
  Clock,
  Youtube,
  Trash2
} from 'lucide-react';
import { UserSettings } from '../types';
import { ACCENT_PRESETS } from '../utils/themeHelper';
import { exportDatabaseJSON, importDatabaseJSON } from '../db/db';
import { ClearProgressModal } from './ClearProgressModal';

interface SettingsViewProps {
  settings: UserSettings;
  onUpdateSettings: (newSettings: UserSettings) => void;
  onDataReload: () => void;
  onClearProgress: () => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onDataReload,
  onClearProgress
}) => {
  const [importStatus, setImportStatus] = useState<{ message: string; isError: boolean } | null>(null);
  const [customHex, setCustomHex] = useState(settings.accentColor);
  const [showClearModal, setShowClearModal] = useState(false);

  const handleSelectAccent = (hex: string) => {
    setCustomHex(hex);
    onUpdateSettings({ ...settings, accentColor: hex });
  };

  const handleExport = async () => {
    try {
      const jsonStr = await exportDatabaseJSON();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const dateStr = new Date().toISOString().split('T')[0];
      a.href = url;
      a.download = `PulseFit_Backup_${dateStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setImportStatus({ message: 'Respaldo JSON exportado correctamente.', isError: false });
    } catch {
      setImportStatus({ message: 'Error al generar la descarga del respaldo JSON.', isError: true });
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async event => {
      const content = event.target?.result as string;
      if (!content) return;
      const res = await importDatabaseJSON(content);
      if (res.success) {
        setImportStatus({ message: 'Respaldo importado con éxito.', isError: false });
        onDataReload();
      } else {
        setImportStatus({ message: res.message, isError: true });
      }
    };
    reader.readAsText(file);
  };

  const videoPrefs = settings.videoSearchPrefs || {};

  return (
    <div className="p-4 space-y-4 max-w-lg mx-auto pb-28 animate-fade-in">
      <div>
        <h2 className="text-lg font-black text-zinc-100">Ajustes & Personalización</h2>
        <p className="text-xs text-zinc-400">Tema dinámico, unidades, video técnico y respaldo offline</p>
      </div>

      {/* Dynamic Accent Color Theme */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md">
        <div className="flex items-center gap-2 mb-3">
          <Palette className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
          <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
            Color de Identidad (Acento Dinámico)
          </h3>
        </div>
        <p className="text-xs text-zinc-400 mb-3">
          Personaliza los botones CTA, indicadores de temporizador y gráficas con contraste garantizado.
        </p>

        <div className="grid grid-cols-3 gap-2.5 mb-3">
          {ACCENT_PRESETS.map(preset => {
            const isSelected = settings.accentColor.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.hex}
                type="button"
                onClick={() => handleSelectAccent(preset.hex)}
                className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition ${
                  isSelected
                    ? 'border-zinc-300 bg-zinc-800/80 shadow-md scale-[1.02]'
                    : 'border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800'
                }`}
              >
                <span
                  className="w-7 h-7 rounded-full shadow-inner border border-black/30 flex items-center justify-center"
                  style={{ backgroundColor: preset.hex }}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3] text-black" />}
                </span>
                <span className="text-[10px] font-semibold text-zinc-300 truncate max-w-full">
                  {preset.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Free HEX input */}
        <div className="flex items-center gap-2 pt-2 border-t border-zinc-800 text-xs">
          <span className="text-zinc-400 text-xs font-medium">Color HEX libre:</span>
          <div className="flex items-center gap-1.5 flex-1">
            <input
              type="color"
              value={customHex}
              onChange={e => handleSelectAccent(e.target.value)}
              className="w-8 h-8 rounded-lg cursor-pointer bg-transparent border-0 p-0"
            />
            <input
              type="text"
              value={customHex}
              onChange={e => handleSelectAccent(e.target.value)}
              className="flex-1 h-8 px-2.5 rounded-lg bg-zinc-900 border border-zinc-800 font-mono text-xs text-zinc-200"
            />
          </div>
        </div>
      </div>

      {/* Units & Volume Calculation */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md space-y-4">
        <div className="flex items-center gap-2">
          <Scale className="w-4 h-4 text-sky-400" />
          <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
            Unidad de Peso & Cálculo
          </h3>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-zinc-200">Unidad de Peso (Opcional)</p>
            <p className="text-[11px] text-zinc-400">Para cuando elijas anotar carga en una serie</p>
          </div>
          <div className="flex bg-zinc-900 rounded-xl p-0.5 border border-zinc-800 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, unit: 'kg' })}
              className={`px-3 py-1.5 rounded-lg transition ${
                settings.unit === 'kg'
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Kilogramos (kg)
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, unit: 'lb' })}
              className={`px-3 py-1.5 rounded-lg transition ${
                settings.unit === 'lb'
                  ? 'bg-zinc-800 text-zinc-100 shadow-sm'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              Libras (lb)
            </button>
          </div>
        </div>
      </div>

      {/* Video Search Preferences */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md space-y-3.5">
        <div className="flex items-center gap-2">
          <Youtube className="w-4 h-4 text-red-400" />
          <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
            Preferencias de Video Técnico
          </h3>
        </div>

        <div className="flex items-center justify-between text-xs">
          <div>
            <p className="font-bold text-zinc-200">Priorizar YouTube Shorts</p>
            <p className="text-[11px] text-zinc-400">Añade "shorts" al enlace de técnica rápida</p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(videoPrefs.preferShorts)}
            onChange={e =>
              onUpdateSettings({
                ...settings,
                videoSearchPrefs: { ...videoPrefs, preferShorts: e.target.checked }
              })
            }
            className="w-5 h-5 rounded accent-[var(--accent-primary)] cursor-pointer"
          />
        </div>

        <div className="text-xs">
          <label className="font-bold text-zinc-200 block mb-1">
            Canal o creador preferido (opcional)
          </label>
          <input
            type="text"
            placeholder="Ej. Powerexplosive, Jeff Nippard..."
            value={videoPrefs.preferredChannel || ''}
            onChange={e =>
              onUpdateSettings({
                ...settings,
                videoSearchPrefs: { ...videoPrefs, preferredChannel: e.target.value }
              })
            }
            className="w-full h-10 px-3 rounded-xl bg-zinc-900 border border-zinc-800 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* Rest Timer Preferences */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md space-y-3.5">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-400" />
          <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
            Temporizador de Descanso
          </h3>
        </div>

        <div className="flex items-center justify-between text-xs">
          <div>
            <p className="font-bold text-zinc-200">Inicio Automático de Descanso</p>
            <p className="text-[11px] text-zinc-400">Inicia cronómetro al marcar serie completa</p>
          </div>
          <input
            type="checkbox"
            checked={settings.autoStartTimer}
            onChange={e => onUpdateSettings({ ...settings, autoStartTimer: e.target.checked })}
            className="w-5 h-5 rounded accent-[var(--accent-primary)] cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-zinc-400" />
            <div>
              <p className="font-bold text-zinc-200">Alerta Sonora (Web Audio API)</p>
              <p className="text-[11px] text-zinc-400">Tono acústico al concluir el descanso</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.soundEnabled}
            onChange={e => onUpdateSettings({ ...settings, soundEnabled: e.target.checked })}
            className="w-5 h-5 rounded accent-[var(--accent-primary)] cursor-pointer"
          />
        </div>

        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <Vibrate className="w-4 h-4 text-zinc-400" />
            <div>
              <p className="font-bold text-zinc-200">Vibración Háptica</p>
              <p className="text-[11px] text-zinc-400">Patrón de vibración si el móvil lo soporta</p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.vibrationEnabled}
            onChange={e => onUpdateSettings({ ...settings, vibrationEnabled: e.target.checked })}
            className="w-5 h-5 rounded accent-[var(--accent-primary)] cursor-pointer"
          />
        </div>
      </div>

      {/* Data Backup & Portability */}
      <div className="bg-[#18181B] border border-[#27272A] rounded-2xl p-4 shadow-md space-y-3">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-purple-400" />
          <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-wider">
            Respaldo Local & Portabilidad JSON
          </h3>
        </div>
        <p className="text-xs text-zinc-400">
          PulseFit opera 100% offline en tu dispositivo. Catálogo v{settings.catalogVersion || '1.2.0'}.
        </p>

        {importStatus && (
          <div
            className={`p-2.5 rounded-xl text-xs font-semibold ${
              importStatus.isError
                ? 'bg-red-950/60 border border-red-800 text-red-300'
                : 'bg-emerald-950/60 border border-emerald-800 text-emerald-300'
            }`}
          >
            {importStatus.message}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={handleExport}
            className="h-11 rounded-xl bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-xs font-bold text-zinc-100 flex items-center justify-center gap-2 transition"
          >
            <Download className="w-4 h-4" />
            Exportar JSON
          </button>

          <label className="h-11 rounded-xl bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-xs font-bold text-zinc-100 flex items-center justify-center gap-2 cursor-pointer transition">
            <Upload className="w-4 h-4" />
            Importar JSON
            <input
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Clear All Progress Zone */}
      <div className="bg-[#18181B] border border-red-900/50 rounded-2xl p-4 shadow-md space-y-3">
        <div className="flex items-center gap-2">
          <Trash2 className="w-4 h-4 text-red-400" />
          <h3 className="text-xs font-bold text-red-300 uppercase tracking-wider">
            Reiniciar Progreso Total
          </h3>
        </div>
        <p className="text-xs text-zinc-400">
          Elimina todo tu historial de sesiones, calendario semanal y chequeos físicos para empezar desde cero.
        </p>
        <button
          type="button"
          onClick={() => setShowClearModal(true)}
          className="w-full h-11 rounded-xl bg-red-950/50 border border-red-800/70 hover:bg-red-900/50 text-xs font-bold text-red-300 flex items-center justify-center gap-2 transition"
        >
          <Trash2 className="w-4 h-4" />
          Limpiar Progreso Total
        </button>
      </div>

      <ClearProgressModal
        isOpen={showClearModal}
        onClose={() => setShowClearModal(false)}
        onConfirmClear={async () => {
          await onClearProgress();
          setImportStatus({
            message: 'Todo el progreso fue eliminado correctamente.',
            isError: false
          });
        }}
      />
    </div>
  );
};
