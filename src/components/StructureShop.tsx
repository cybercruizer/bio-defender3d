/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { StructureType, STRUCTURE_CONFIGS, GameState } from '../types';
import { Shield, Target, Snowflake, Flame, Sun, Zap, Trash2 } from 'lucide-react';

interface StructureShopProps {
  gameState: GameState;
  onSelectStructure: (type: StructureType | null) => void;
  onSellMode: () => void;
  isSellModeActive: boolean;
}

const structureIconMap: Record<StructureType, React.ReactNode> = {
  COMMAND: <Shield className="w-5 h-5 text-sky-400" />,
  WALL: <Shield className="w-5 h-5 text-slate-400" />,
  PEASHOOTER: <Target className="w-5 h-5 text-emerald-400" />,
  FREEZER: <Snowflake className="w-5 h-5 text-cyan-400" />,
  SPLASHER: <Flame className="w-5 h-5 text-amber-500" />,
  SOLAR: <Sun className="w-5 h-5 text-yellow-500" />,
  TESLA: <Zap className="w-5 h-5 text-fuchsia-400" />,
};

export default function StructureShop({
  gameState,
  onSelectStructure,
  onSellMode,
  isSellModeActive,
}: StructureShopProps) {
  const currentSelected = gameState.selectedStructureType;

  // Build list of purchasable buildings (command center is built already, cannot buy another, but can upgrade)
  const buyableTypes: StructureType[] = ['SOLAR', 'WALL', 'PEASHOOTER', 'FREEZER', 'SPLASHER', 'TESLA'];

  return (
    <div className="flex flex-col gap-4 bg-slate-900/60 backdrop-blur border border-slate-800 p-4 rounded-xl shadow-lg">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
        <h3 className="font-semibold text-sm uppercase tracking-wider text-slate-200 font-sans flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
          Dock Konstruksi Defensif
        </h3>
        <span className="text-[10px] bg-slate-800 text-slate-400 px-2 py-0.5 rounded font-mono">
          PvZ 3D Voxel
        </span>
      </div>

      {/* Grid of structures */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {buyableTypes.map((type) => {
          const config = STRUCTURE_CONFIGS[type];
          const isSelected = currentSelected === type && !isSellModeActive;
          const isAffordable = gameState.suns >= config.sunCost && gameState.scrap >= config.scrapCost;

          // Unlock Tesla and Splasher only if command center/base upgrade level is high enough!
          // This represents a stunning RTS lock-step progression
          const isUnlocked =
            type !== 'TESLA' && type !== 'SPLASHER'
              ? true
              : type === 'SPLASHER'
              ? gameState.baseUpgradeLevel >= 2
              : gameState.baseUpgradeLevel >= 3;

          return (
            <button
              key={type}
              onClick={() => isUnlocked && onSelectStructure(isSelected ? null : type)}
              disabled={!isUnlocked}
              className={`relative flex flex-col items-center p-3 rounded-lg border text-center transition group cursor-pointer ${
                isSelected
                  ? 'bg-cyan-950/40 border-cyan-400 shadow-lg shadow-cyan-950/20'
                  : 'bg-slate-900 border-slate-800 hover:border-slate-700 hover:bg-slate-800/80'
              } ${!isUnlocked ? 'opacity-40 cursor-not-allowed bg-slate-950' : ''}`}
              id={`shop-item-${type.toLowerCase()}`}
            >
              <div
                className={`w-11 h-11 flex items-center justify-center rounded-lg mb-2 transition-transform duration-300 group-hover:scale-110 ${
                  isSelected ? 'bg-cyan-900/60' : 'bg-slate-950'
                }`}
              >
                {structureIconMap[type]}
              </div>

              <div className="font-medium text-xs text-slate-100 truncate w-full">
                {config.name}
              </div>

              {/* Resource Cost Indicator Tag */}
              <div className="flex items-center gap-1.5 mt-1.5 justify-center">
                {config.sunCost > 0 && (
                  <span
                    className={`text-[10px] font-bold font-mono px-1 py-0.5 rounded flex items-center gap-0.5 ${
                      gameState.suns >= config.sunCost ? 'text-yellow-400' : 'text-red-400 bg-red-950/20'
                    }`}
                  >
                    🔆{config.sunCost}
                  </span>
                )}
                {config.scrapCost > 0 && (
                  <span
                    className={`text-[10px] font-bold font-mono px-1 py-0.5 rounded flex items-center gap-0.5 ${
                      gameState.scrap >= config.scrapCost ? 'text-sky-400' : 'text-red-400 bg-red-950/20'
                    }`}
                  >
                    ⚙️{config.scrapCost}
                  </span>
                )}
              </div>

              {/* Locked overlay info */}
              {!isUnlocked && (
                <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-xs flex flex-col items-center justify-center rounded-lg p-1.5">
                  <span className="text-[11px] font-bold text-rose-500 uppercase tracking-widest font-mono">
                    Terkunci
                  </span>
                  <p className="text-[8px] text-slate-400 mt-1">
                    Req Level Base {type === 'SPLASHER' ? '2' : '3'}
                  </p>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Selling and removal actions */}
      <div className="flex flex-col md:flex-row gap-3.5 border-t border-slate-800 pt-3.5 mt-1 items-stretch md:items-center justify-between text-xs text-slate-400">
        <div className="flex flex-col gap-1 max-w-lg">
          {currentSelected ? (
            <div>
              <span className="font-semibold text-slate-200">{STRUCTURE_CONFIGS[currentSelected].name}</span>:{' '}
              {STRUCTURE_CONFIGS[currentSelected].description}
            </div>
          ) : isSellModeActive ? (
            <div className="text-rose-400 font-semibold animation-pulse">
              🛡️ Mode Penghapusan Aktif! Klik bangunan apa saja di grid 3D untuk menuai kembali 50% sumber dayanya.
            </div>
          ) : (
            <div>Pilih bangunan di atas kemudian klik di grid peta untuk melancarkan taktik pertahanan markas Anda.</div>
          )}
        </div>

        <button
          onClick={onSellMode}
          className={`px-4 py-2.5 rounded-lg font-medium border flex items-center justify-center gap-2 transition cursor-pointer shrink-0 ${
            isSellModeActive
              ? 'bg-rose-950/30 border-rose-500 text-rose-300'
              : 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-white'
          }`}
          id="btn-sell-mode"
        >
          <Trash2 className="w-4 h-4" />
          {isSellModeActive ? 'Batal Jual' : 'Bongkar Menara'}
        </button>
      </div>
    </div>
  );
}
