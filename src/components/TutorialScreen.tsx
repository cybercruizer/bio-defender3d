/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Target, Sun, Zap, Shield, HelpCircle, Activity } from 'lucide-react';

interface TutorialScreenProps {
  onClose: () => void;
}

export default function TutorialScreen({ onClose }: TutorialScreenProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
      <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl max-w-2xl w-full shadow-2xl flex flex-col gap-5 max-h-[90vh] overflow-y-auto">
        
        {/* Header */}
        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
          <Activity className="w-7 h-7 text-cyan-400" />
          <div>
            <h2 className="text-xl font-bold text-slate-100 uppercase tracking-widest font-sans">
              BIO-DEFENDERS 3D
            </h2>
            <p className="text-xs text-slate-400">Panduan Taktis Pusat Pertahanan Markas Dinamis</p>
          </div>
        </div>

        {/* Content Section */}
        <div className="flex flex-col gap-4 text-xs text-slate-300 leading-relaxed font-sans">
          <p>
            Selamat datang di <strong className="text-cyan-400">Bio-Defenders 3D</strong>, sebuah game strategi
            pertahanan menara real-time bersilang aksi gaya <em>Plants vs. Zombies</em>, namun dengan grafis 3D voxel dinamis!
          </p>

          <h3 className="font-semibold text-sky-400 text-sm flex items-center gap-1.5 mt-1">
            <Shield className="w-4 h-4" /> Kunci Kustomisasi &amp; Jalur Berkelok (Dynamic Mazing):
          </h3>
          <p className="pl-6 text-slate-400">
            Berbeda dengan PvZ konvensional dengan lajur datar, monster mutant di sini bernavigasi menggunakan
            <strong> kecerdasan rute tersingkat</strong>. Dengan mengonstruksi <strong className="text-slate-200">Bio-Shield Wall</strong>, 
            Anda dapat mendesain rute rumit untuk menyalurkan mutant ke koridor pembantaian. 
            <span className="text-amber-400 block mt-1">⚠️ Awas: Jika seluruh jalur benar-benar terblokir, mutant akan langsung menyerang tembok pemutus arus tersebut!</span>
          </p>

          <h3 className="font-semibold text-emerald-400 text-sm flex items-center gap-1.5 mt-1">
            <Target className="w-4 h-4" /> Memperoleh Dua Sumber Daya Utama:
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pl-6 mt-1">
            <div className="p-2.5 rounded bg-slate-950/40 border border-slate-800/40">
              <span className="font-bold text-yellow-400 flex items-center gap-1">🔆 Suns (Energi Matahari)</span>
              <p className="text-slate-400 text-[11px] mt-0.5">
                Gunakan untuk membeli struktur pertahanan dasar. Diperoleh dari langit atau letakkan 
                <strong> Bio-Collector (Solar)</strong>.
              </p>
            </div>
            <div className="p-2.5 rounded bg-slate-950/40 border border-slate-800/40">
              <span className="font-bold text-sky-400 flex items-center gap-1">⚙️ Scrap (Logam Rongsokan)</span>
              <p className="text-slate-400 text-[11px] mt-0.5">
                Digunakan untuk upgrada Pusat Komando Base dan meluncurkan taktik RTS. Diperoleh dari bangkai mutant yang dihancurkan.
              </p>
            </div>
          </div>

          <h3 className="font-semibold text-amber-500 text-sm flex items-center gap-1.5 mt-1">
            <Zap className="w-4 h-4" /> Menguasai Kamera 3D &amp; RTS Taktis:
          </h3>
          <ul className="list-disc pl-10 text-slate-400 space-y-1">
            <li><strong>Putar Visual 3D</strong>: Seret kanvas dengan <kbd className="bg-slate-800 text-slate-200 px-1 rounded text-[10px]">Klik Kanan / Shift + Seret</kbd> atau gunakan tombol kontrol di atas.</li>
            <li><strong>Suns Auto-Collect</strong>: Cukup gerakkan kursor Anda melintasi gelembung energi kuning untuk memanennya secara otomatis.</li>
            <li><strong>Menuai Taktis (Sell)</strong>: Gunakan mode Bongkar Menara untuk memindahkan atau menata ulang markas.</li>
            <li><strong>Taktik RTS</strong>: Gunakan pengeboman Air Strike di panel kanan, atau picu Overdrive kecepatan tembak x2.</li>
          </ul>
        </div>

        {/* Footer actions */}
        <div className="flex justify-end gap-2.5 border-t border-slate-800 pt-4 mt-1">
          <button
            onClick={onClose}
            className="w-full sm:w-auto py-2.5 px-6 rounded-xl font-bold text-sm bg-gradient-to-r from-cyan-500 to-sky-600 hover:from-cyan-400 hover:to-sky-500 text-slate-950 hover:scale-[1.02] shadow-lg transition duration-300 cursor-pointer text-center"
            id="btn-close-tutorial"
          >
            Siap Melindungi Markas!
          </button>
        </div>

      </div>
    </div>
  );
}
