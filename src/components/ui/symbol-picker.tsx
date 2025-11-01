import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Star, Search, X } from 'lucide-react';

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  availableSymbols: string[]; // USDT pairs, e.g., BTCUSDT
  allCoins?: any[]; // optional CoinGecko markets for richer labels
  favorites: string[];
  onToggleFavorite: (s: string) => void;
  onSelect: (s: string) => void;
};

function baseOf(sym: string) { return sym.replace(/USDT$/,''); }

export default function SymbolPickerModal({ open, onOpenChange, availableSymbols, allCoins, favorites, onToggleFavorite, onSelect }: Props) {
  const [q, setQ] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const coinBySymbol = useMemo(() => {
    const map: Record<string, any> = {};
    try {
      (allCoins||[]).forEach((c: any) => { if (c && c.symbol) map[(c.symbol || '').toUpperCase()] = c; });
    } catch {}
    return map;
  }, [allCoins]);

  const list = useMemo(() => {
    const favSet = new Set(favorites);
    const arr = (availableSymbols||[]).slice();
    arr.sort((a,b) => {
      const af = favSet.has(a) ? -1 : 1;
      const bf = favSet.has(b) ? -1 : 1;
      if (af !== bf) return af - bf;
      return a.localeCompare(b);
    });
    const lower = q.trim().toLowerCase();
    if (!lower) return arr;
    return arr.filter(s => s.toLowerCase().includes(lower) || baseOf(s).toLowerCase().includes(lower));
  }, [availableSymbols, favorites, q]);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 40); }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">Select Symbol</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input ref={inputRef} placeholder="Search name or symbol..." value={q} onChange={e=>setQ(e.target.value)} className="pl-9" />
            {q && <button className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={()=>setQ('')}><X className="w-4 h-4"/></button>}
          </div>
          <div className="max-h-96 overflow-y-auto rounded-lg border border-border/30">
            <table className="w-full text-sm">
              <thead className="bg-card/50 text-xs text-muted-foreground">
                <tr><th className="text-left p-2">Fav</th><th className="text-left p-2">Symbol</th><th className="text-left p-2">Name</th><th className="text-right p-2">Action</th></tr>
              </thead>
              <tbody>
                {list.map(sym => {
                  const base = baseOf(sym);
                  const coin = coinBySymbol[base];
                  return (
                    <tr key={sym} className="border-t border-border/20 hover:bg-card/40">
                      <td className="p-2 align-middle">
                        <button className="text-yellow-400" onClick={()=>onToggleFavorite(sym)} title={favorites.includes(sym)?'Unfavorite':'Favorite'}>
                          <Star className={`w-4 h-4 ${favorites.includes(sym)?'fill-yellow-400':''}`} />
                        </button>
                      </td>
                      <td className="p-2 font-medium">{base}/USDT</td>
                      <td className="p-2 text-muted-foreground">{coin?.name || base}</td>
                      <td className="p-2 text-right"><Button size="sm" onClick={()=>onSelect(sym)}>Select</Button></td>
                    </tr>
                  );
                })}
                {list.length===0 && (
                  <tr><td className="p-3 text-center text-muted-foreground" colSpan={4}>No results</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
