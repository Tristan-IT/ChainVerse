import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Coins, TrendingUp, Plus, ArrowRight } from "lucide-react";
import React, { useState } from "react";

interface Holding { symbol: string; amount: number; price: number; }

interface PortfolioSimulatorModalProps {
	open: boolean;
	onOpenChange: (v: boolean) => void;
}

const mockPrices: Record<string, number> = { BTC: 65000, ETH: 3200, SOL: 180 };

const PortfolioSimulatorModal: React.FC<PortfolioSimulatorModalProps> = ({ open, onOpenChange }) => {
	const [holdings, setHoldings] = useState<Holding[]>([
		{ symbol: 'BTC', amount: 0.15, price: mockPrices.BTC },
		{ symbol: 'ETH', amount: 2.1, price: mockPrices.ETH },
	]);
	const [balance, setBalance] = useState(10000);
	const [symbol, setSymbol] = useState('SOL');
	const [amount, setAmount] = useState(1);

	const addHolding = () => {
		const p = mockPrices[symbol];
		if (!p) return;
		const cost = p * amount;
		if (cost > balance) return;
		setHoldings(h => {
			const idx = h.findIndex(x => x.symbol === symbol);
			if (idx >= 0) {
				const copy = [...h];
				copy[idx] = { ...copy[idx], amount: copy[idx].amount + amount };
				return copy;
			}
			return [...h, { symbol, amount, price: p }];
		});
		setBalance(b => b - cost);
	};

	const totalValue = holdings.reduce((s, h) => s + h.amount * mockPrices[h.symbol], 0) + balance;
	const pnl = holdings.reduce((s, h) => s + (mockPrices[h.symbol] - h.price) * h.amount, 0);

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-w-2xl">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">Portfolio Simulator <Coins className="w-4 h-4" /></DialogTitle>
					<DialogDescription className="text-xs">Latihan strategi tanpa resiko nyata.</DialogDescription>
				</DialogHeader>
				<div className="space-y-6">
					<div className="grid grid-cols-2 gap-4 text-sm">
						<div className="p-4 rounded-xl bg-card/60 border border-border/30">
							<div className="text-muted-foreground mb-1">Virtual Balance</div>
							<div className="text-xl font-semibold">${balance.toLocaleString()}</div>
						</div>
						<div className="p-4 rounded-xl bg-card/60 border border-border/30">
							<div className="text-muted-foreground mb-1">Total Value</div>
							<div className="text-xl font-semibold">${totalValue.toLocaleString()}</div>
						</div>
					</div>
					<div className="p-4 rounded-xl bg-gradient-to-br from-primary/10 to-accent/10 border border-border/30 flex items-center justify-between">
						<div className="flex items-center gap-2 text-sm">
							<TrendingUp className="w-4 h-4 text-secondary" />
							P&L: <span className={`font-medium ${pnl>=0? 'text-secondary':'text-red-500'}`}>{pnl>=0?'+':''}{pnl.toFixed(2)}</span>
						</div>
						<Button size="sm" variant="outline" className="gap-1">Laporan <ArrowRight className="w-3 h-3" /></Button>
					</div>
					<div className="space-y-3 max-h-56 overflow-y-auto pr-2">
						{holdings.map(h => (
							<div key={h.symbol} className="flex items-center justify-between text-sm p-3 rounded-lg bg-card/40 border border-border/30">
								<div className="flex items-center gap-3">
									<div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary/30 to-secondary/30 flex items-center justify-center text-xs font-bold">{h.symbol}</div>
									<div>
										<div className="font-medium">{h.symbol}</div>
										<div className="text-muted-foreground text-xs">Avg ${h.price.toLocaleString()}</div>
									</div>
								</div>
								<div className="text-right">
									<div className="font-medium">{h.amount} {h.symbol}</div>
									<div className="text-xs text-muted-foreground">${(h.amount*mockPrices[h.symbol]).toLocaleString()}</div>
								</div>
							</div>
						))}
					</div>
					<div className="flex items-end gap-3 pt-2">
						<div className="flex-1 grid grid-cols-2 gap-3 text-sm">
							<div className="space-y-1">
								<label className="text-xs font-medium">Asset</label>
								<select value={symbol} onChange={e=>setSymbol(e.target.value)} className="w-full rounded-md bg-card/50 border border-border/30 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/40">
									{Object.keys(mockPrices).map(s => <option key={s}>{s}</option>)}
								</select>
							</div>
							<div className="space-y-1">
								<label className="text-xs font-medium">Amount</label>
								<input type="number" min={0.01} step={0.01} value={amount} onChange={e=>setAmount(parseFloat(e.target.value)||0)} className="w-full rounded-md bg-card/50 border border-border/30 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary/40" />
							</div>
						</div>
						<Button type="button" size="sm" onClick={addHolding} disabled={mockPrices[symbol]*amount>balance || amount<=0} className="gap-1 btn-secondary"><Plus className="w-4 h-4" /> Buy</Button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
};

export default PortfolioSimulatorModal;
