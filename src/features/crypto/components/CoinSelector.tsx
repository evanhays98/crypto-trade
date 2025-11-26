import React, { useEffect, useMemo, useState } from 'react';
import { cn } from '@/shared/utils/cn';
import { useCryptoStore } from '@/features/crypto/store/cryptoStoreHooks';
import { useCryptoActions } from '@/features/crypto/hooks/useCryptoActions';
import { Coin } from '@/features/crypto/types/crypto';
import { Loader } from '@/shared/components/Loader';

interface Props {
  className?: string;
}

export const CoinSelector: React.FC<Props> = ({ className }) => {
  const { coinList, selectedCoin, isLoadingCoins } = useCryptoStore();
  const { loadCoins, selectCoin } = useCryptoActions();
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const hasCoinList = coinList.length > 0;

  useEffect(() => {
    if (!hasCoinList) {
      loadCoins();
    }
  }, [hasCoinList, loadCoins]);

  const filteredCoins = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return coinList.filter(
      (coin) =>
        coin.name.toLowerCase().includes(term) ||
        coin.symbol.toLowerCase().includes(term),
    );
  }, [coinList, searchTerm]);

  const handleSelect = (coin: Coin) => {
    selectCoin(coin);
    setIsOpen(false);
    setSearchTerm('');
  };

  return (
    <div className={cn('relative w-56', className)}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center gap-2 px-3 py-2 bg-slate-700/50 rounded-lg border border-white/10 hover:border-white/20 transition-colors"
      >
        {selectedCoin ? (
          <>
            {selectedCoin.image && (
              <img src={selectedCoin.image} alt={selectedCoin.name} className="w-5 h-5 rounded-full" />
            )}
            <span className="font-medium text-sm text-white truncate">{selectedCoin.name}</span>
            <span className="text-white/40 uppercase text-xs">{selectedCoin.symbol}</span>
          </>
        ) : (
          <span className="text-white/40 text-sm">Select crypto</span>
        )}
        <svg
          className={cn('ml-auto w-3.5 h-3.5 text-white/40 transition-transform flex-shrink-0', isOpen && 'rotate-180')}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-1 bg-slate-800 rounded-lg border border-white/10 overflow-hidden z-50">
          <div className="p-2 border-b border-white/10">
            <input
              type="text"
              placeholder="Search coins..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-2.5 py-1.5 text-sm bg-slate-700/50 text-white placeholder-white/30 rounded-md outline-none focus:ring-2 focus:ring-blue-500/50"
              autoFocus
            />
          </div>

          <div className="max-h-64 overflow-y-auto">
            {isLoadingCoins ? (
              <div className="flex items-center justify-center py-6">
                <Loader />
              </div>
            ) : filteredCoins.length === 0 ? (
              <div className="py-3 text-center text-white/40 text-sm">No coins found</div>
            ) : (
              filteredCoins.map((coin) => (
                <button
                  key={coin.id}
                  type="button"
                  onClick={() => handleSelect(coin)}
                  className={cn(
                    'w-full flex items-center gap-2 px-3 py-2 hover:bg-white/5 transition-colors text-left',
                    selectedCoin?.id === coin.id && 'bg-white/10',
                  )}
                >
                  {coin.image && (
                    <img src={coin.image} alt={coin.name} className="w-5 h-5 rounded-full flex-shrink-0" />
                  )}
                  <span className="font-medium text-sm text-white truncate">{coin.name}</span>
                  <span className="text-white/40 uppercase text-xs flex-shrink-0">{coin.symbol}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
