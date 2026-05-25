/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { GameState } from '../types';
import { ShieldAlert, Zap, Hammer, Bomb, Trophy, Coins, TrendingUp } from 'lucide-react';

interface BaseCustomizerProps {
  gameState: GameState;
  onUpgradeBase: () => void;
  onTriggerAbility: (abilityType: 'OVERDRIVE' | 'AIRSTRIKE' | 'REPAIR_ALL') => void;
  activeAirstrikeTargeting: boolean;
  onCancelAirstrike: () => void;
  overdriveRemaining: number; // framing timer
}

export default function BaseCustomizer({
  gameState,
  onUpgradeBase,
  onTriggerAbility,
  activeAirstrikeTargeting,
  onCancelAirstrike,
  overdriveRemaining,
}: BaseCustomizerProps) {
  const currentBaseLvl = gameState.baseUpgradeLevel;
  const upgradeCostSuns = currentBaseLvl * 180;
  const upgradeCostScrap = currentBaseLvl * 60;
  
  const canUpgrade =
    gameState.suns >= upgradeCostSuns &&
    gameState.scrap >= upgradeCostScrap &&
    currentBaseLvl < 3; // cap level 3

  return (
    <div className="flex flex-col gap-4 bg-slate-900/60 backdrop-blur border border-slate-800 p-4 rounded-xl shadow-lg h-full justify-between">
      
      {/* 1. Base Command Info & Upgrade */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-2.5">
          <ShieldAlert className="w-5 h-5 text-sky-400" />
          <div>
            <h3 className="font-semibold text-sm text-slate-100 uppercase tracking-wider font-sans">
              Pusat Komando Markas
            </h3>
            <p className="text-[10px] text-slate-400">Upgrada untuk membuka menara berat</p>
          </div>
        </div>

        {/* Current status info */}
        <div className="grid grid-cols-2 gap-2 bg-slate-950/60 p-3 rounded-lg border border-slate-800/60 font-mono text-xs">
          <div>
            <div className="text-slate-500 text-[10px]">LEVEL BASE</div>
            <div className="text-lg font-bold text-sky-400 flex items-center gap-1.5 mt-0.5">
              <span>★ {currentBaseLvl}</span>
              {currentBaseLvl === 3 && (
                <span className="text-[9px] bg-emerald-950 text-emerald-400 px-1 py-0.5 rounded">MAX</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-slate-500 text-[10px]">TOWER AKTIF</div>
            <div className="text-lg font-bold text-slate-300 mt-0.5">
              {gameState.structures.length} / 40
            </div>
          </div>
        </div>

        {/* Upgrade Base controls */}
        {currentBaseLvl < 3 ? (
          <div className="bg-slate-950/40 p-3 rounded-lg border border-slate-800/40">
            <div className="flex items-center justify-between text-xs mb-2">
              <span className="text-slate-400 flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Upgrada ke Lvl {currentBaseLvl + 1}
              </span>
            </div>
            
            {/* Upgrade cost stats */}
            <div className="flex items-center gap-2.5 mb-2.5">
              <span className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${gameState.suns >= upgradeCostSuns ? 'text-yellow-400 bg-yellow-950/10' : 'text-slate-400'}`}>
                🔆 {upgradeCostSuns} Suns
              </span>
              <span className={`text-xs font-mono font-bold px-1.5 py-0.5 rounded ${gameState.scrap >= upgradeCostScrap ? 'text-sky-400 bg-sky-950/10' : 'text-slate-400'}`}>
                ⚙️ {upgradeCostScrap} Scrap
              </span>
            </div>

            <button
              onClick={onUpgradeBase}
              disabled={!canUpgrade}
              className={`w-full py-2 px-3 rounded-lg font-medium text-xs border text-center transition cursor-pointer ${
                canUpgrade
                  ? 'bg-sky-900/60 hover:bg-sky-800 border-sky-400 text-sky-100 hover:text-white shadow-md'
                  : 'bg-slate-950 border-slate-800 text-slate-500 cursor-not-allowed'
              }`}
              id="btn-upgrade-base"
            >
              Laksanakan Upgrada Markas
            </button>
          </div>
        ) : (
          <div className="bg-emerald-950/10 border border-emerald-800/30 p-3 rounded-lg text-xs text-emerald-400 text-center">
            🔒 Kompleks Komando Anda telah disempurnakan ke tingkat maksimum (Lvl 3).
          </div>
        )}
      </div>

      {/* 2. Real-time RTS Tactical Abilities */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-1.5 border-b border-slate-800 pb-2">
          <Zap className="w-4.5 h-4.5 text-amber-400" />
          <h4 className="font-semibold text-xs tracking-wide text-slate-300 uppercase">
            Sistem Taktis RTS Real-Time
          </h4>
        </div>

        {/* Ability 1: Overdrive */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/40 border border-slate-800/40">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-amber-300">Overdrive Defensif</span>
            <span className="text-[10px] text-slate-400">Suns x2 kecepatan tembak (10d)</span>
          </div>
          <button
            onClick={() => onTriggerAbility('OVERDRIVE')}
            disabled={gameState.suns < 80 || overdriveRemaining > 0}
            className={`px-3 py-1.5 rounded-md font-mono font-bold text-xs border transition cursor-pointer shrink-0 ${
              overdriveRemaining > 0
                ? 'bg-amber-950 text-amber-300 border-amber-500/50 animate-pulse'
                : gameState.suns >= 80
                ? 'bg-amber-900/20 text-amber-200 border-amber-500/60 hover:bg-amber-500 hover:text-slate-950 hover:border-amber-400'
                : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
            id="btn-ability-overdrive"
          >
            {overdriveRemaining > 0 ? `${Math.ceil(overdriveRemaining / 30)}d` : '🔆 80'}
          </button>
        </div>

        {/* Ability 2: Air Strike */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/40 border border-slate-800/40">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-red-300">Sinyal Pengeboman</span>
            <span className="text-[10px] text-slate-400">Bombardir AoE di grid mana saja</span>
          </div>
          {activeAirstrikeTargeting ? (
            <button
              onClick={onCancelAirstrike}
              className="px-3 py-1.5 rounded-md font-bold text-xs bg-red-900 border border-rose-500 text-rose-100 transition animate-pulse shrink-0 cursor-pointer"
              id="btn-cancel-airstrike"
            >
              Batal Target
            </button>
          ) : (
            <button
              onClick={() => onTriggerAbility('AIRSTRIKE')}
              disabled={gameState.scrap < 45}
              className={`px-3 py-1.5 rounded-md font-mono font-bold text-xs border transition cursor-pointer shrink-0 ${
                gameState.scrap >= 45
                  ? 'bg-red-950/20 text-red-200 border-red-500/50 hover:bg-red-500 hover:text-white hover:border-red-400'
                  : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
              }`}
              id="btn-ability-airstrike"
            >
              ⚙️ 45
            </button>
          )}
        </div>

        {/* Ability 3: Wall Nano-Repair */}
        <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-950/40 border border-slate-800/40">
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-emerald-300">Nano-Repair Massal</span>
            <span className="text-[10px] text-slate-400">Pulihkan semua Wall mendadak</span>
          </div>
          <button
            onClick={() => onTriggerAbility('REPAIR_ALL')}
            disabled={gameState.scrap < 30}
            className={`px-3 py-1.5 rounded-md font-mono font-bold text-xs border transition cursor-pointer shrink-0 ${
              gameState.scrap >= 30
                ? 'bg-emerald-950/20 text-emerald-200 border-emerald-500/50 hover:bg-emerald-500 hover:text-slate-950 hover:border-emerald-400'
                : 'bg-slate-950 border-slate-800 text-slate-600 cursor-not-allowed'
            }`}
            id="btn-ability-repair"
          >
            ⚙️ 30
          </button>
        </div>
      </div>

    </div>
  );
}
