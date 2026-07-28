import { useState } from "react";
import { X, LogOut } from "lucide-react";
import { AuthUser } from "../services/auth";

interface SettingsDialogProps {
  onClose: () => void;
  user: AuthUser | null;
  signIn: () => Promise<AuthUser>;
  signOut: () => Promise<void>;
  onOpenTutorial?: () => void;
  onLoadTemplate?: () => void;
  onExportProject?: () => void;
  onExportCSV?: () => void;
  onImportCSV?: () => void;
}

export default function SettingsDialog({ onClose, user, signIn, signOut, onOpenTutorial, onLoadTemplate, onExportProject, onExportCSV, onImportCSV }: SettingsDialogProps) {
  const [signingIn, setSigningIn] = useState(false);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-sm">
      <div className="glass-card p-6 w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-200">Settings</h2>
          <button onClick={onClose} className="p-1 text-slate-500 hover:text-slate-300 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Google Account */}
        <div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Google Account</h3>
          <div className="bg-white/5 rounded-xl p-3 space-y-2">
            {user ? (
              <>
                <p className="text-xs text-slate-400">Signed in as:</p>
                <p className="text-sm font-semibold text-slate-200">{user.name}</p>
                {user.email && (
                  <p className="text-xs text-slate-500 font-mono">{user.email}</p>
                )}
                <button onClick={async () => { try { await signOut(); } catch (e) { console.error("Sign out failed:", e); alert("Sign out failed"); } }}
                  className="mt-2 flex items-center gap-1.5 text-xs font-bold text-rose-400 hover:text-rose-300 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg transition-colors cursor-pointer">
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </>
            ) : (
              <div className="flex flex-col items-center gap-2 py-2">
                <p className="text-xs text-slate-500">Not signed in</p>
                <button
                  disabled={signingIn}
                  onClick={async () => {
                    setSigningIn(true);
                    try { await signIn(); }
                    catch (err) {
                      const msg = err instanceof Error ? err.message : String(err);
                      if (msg.includes("Redirecting to Google")) return;
                      console.error("[AUTH] Sign-in failed:", msg);
                      alert(`Google sign-in failed: ${msg}`);
                    } finally {
                      setSigningIn(false);
                    }
                  }}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-colors cursor-pointer ${signingIn ? "bg-indigo-800 text-indigo-300 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-500 text-white"}`}>
                  {signingIn ? "Signing in…" : "Sign in with Google"}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Export */}
        <div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Export</h3>
          <div className="bg-white/5 rounded-xl p-3 flex items-center justify-between">
            <p className="text-xs text-slate-300">Download project as JSON file</p>
            <button onClick={() => { onExportProject?.(); onClose(); }}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-lg cursor-pointer">
              Download
            </button>
          </div>
        </div>

        {/* Localization */}
        <div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Localization</h3>
          <div className="bg-white/5 rounded-xl p-3 space-y-2">
            <p className="text-xs text-slate-500">Export text to CSV for translation, then re-import.</p>
            <div className="flex gap-2">
              <button onClick={() => { onExportCSV?.(); onClose(); }}
                className="flex-1 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg cursor-pointer">
                Export CSV
              </button>
              <button onClick={() => { onImportCSV?.(); }}
                className="flex-1 py-1.5 glass-button text-slate-300 text-xs font-bold rounded-lg cursor-pointer">
                Import CSV
              </button>
            </div>
          </div>
        </div>

        {/* Help */}
        <div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Help</h3>
          <div className="bg-white/5 rounded-xl p-3">
            <button onClick={() => { onClose(); onOpenTutorial?.(); }}
              className="w-full py-2 px-3 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold rounded-xl cursor-pointer">
              📚 View Tutorial
            </button>
            <button onClick={() => { onClose(); onLoadTemplate?.(); }}
              className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold rounded-xl cursor-pointer mt-2">
              🏰 Load Test Project (Ravenwood Manor)
            </button>
          </div>
        </div>

        {/* About */}
        <div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">About</h3>
          <div className="bg-white/5 rounded-xl p-3">
            <p className="text-sm font-bold text-slate-200">Chrysanthemum</p>
            <p className="text-xs text-slate-500 font-mono mt-0.5">Version 1.0.2</p>
            <p className="text-xs text-slate-500 font-mono">Built with Tauri + React</p>
          </div>
        </div>
      </div>
    </div>
  );
}
