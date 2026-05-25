/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Trophy, ShieldAlert, RotateCcw } from 'lucide-react';

interface GameOverScreenProps {
  score: number;
  wave: number;
  isWon: boolean;
  onRestart: () => void;
}

export default function GameOverScreen({ score, wave, isWon, onRestart }: GameOverScreenProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-fade-in">
      <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl max-w-md w-full shadow-2xl flex flex-col items-center text-center gap-5">
        
        {/* Visual Symbol */}
        <div className={`w-18 h-18 rounded-full flex items-center justify-center ${
          isWon ? 'bg-emerald-900/60 border-2 border-emerald-500/80' : 'bg-red-900/60 border-2 border-red-500/80'
        }`}>
          {isWon ? (
            <Trophy className="w-9 h-9 text-emerald-400 animate-bounce" />
          ) : (
            <ShieldAlert className="w-9 h-9 text-red-400" />
          )}
        </div>

        {/* Major Banner */}
        <div>
          <h2 className={`text-2xl font-bold uppercase tracking-wider ${
            isWon ? 'text-emerald-400' : 'text-red-500'
          }`}>
            {isWon ? 'Pertempuran Dimenangkan!' : 'Pusat Komando Hancur!'}
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            {isWon 
              ? 'Anda berhasil menahan seluruh gelombang serangan mutant biologis.' 
              : 'Mutant menembus barikade dan menghancurkan reaktor utama.'}
          </p>
        </div>

        {/* Stats and score breakdown */}
        <div className="w-full bg-slate-950/80 border border-slate-800 rounded-lg p-4 font-mono text-sm flex flex-col gap-2">
          <div className="flex justify-between items-center text-slate-400 border-b border-slate-800 pb-1.5">
            <span>GELOMBANG TERCAPAI:</span>
            <span className="text-slate-100 font-bold">Gelombang {wave}</span>
          </div>
          <div className="flex justify-between items-center text-slate-400">
            <span>SKOR AKHIR TAKTIS:</span>
            <span className="text-yellow-400 font-extrabold text-lg">{score} PTS</span>
          </div>
        </div>

        {/* Retrying trigger */}
        <button
          onClick={onRestart}
          className="w-full py-3 px-5 rounded-xl font-bold bg-gradient-to-r from-sky-500 to-cyan-500 hover:from-sky-400 hover:to-cyan-400 text-slate-950 flex items-center justify-center gap-2 transition hover:scale-[1.01] cursor-pointer shadow-lg"
          id="btn-restart-game"
        >
          <RotateCcw className="w-4 h-4" />
          Mulai Ulang Taktik
        </button>

      </div>
    </div>
  );
}
