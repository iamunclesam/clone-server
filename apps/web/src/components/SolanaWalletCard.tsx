"use client";

import { useState } from "react";
import { api, SolanaWalletInfo } from "@/lib/api";

interface SolanaWalletCardProps {
  companyId: string;
  wallet: SolanaWalletInfo;
  onRefresh?: () => void;
}

export function SolanaWalletCard({ companyId, wallet, onRefresh }: SolanaWalletCardProps) {
  const [recipient, setRecipient] = useState("");
  const [amountSol, setAmountSol] = useState("0.5");
  const [purpose, setPurpose] = useState("");
  const [transacting, setTransacting] = useState(false);
  const [resultMessage, setResultMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showTransactModal, setShowTransactModal] = useState(false);

  const handleTransact = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amountSol);
    if (!recipient.trim() || isNaN(val) || val <= 0 || !purpose.trim()) {
      setErrorMessage("Please enter valid recipient address, amount, and purpose.");
      return;
    }

    setTransacting(true);
    setErrorMessage(null);
    setResultMessage(null);

    try {
      const res = await api.transactSolana(companyId, {
        cloneId: wallet.cloneId,
        recipient: recipient.trim(),
        amountSol: val,
        purpose: purpose.trim(),
        type: "EXPENSE",
      });

      if (res.executed) {
        setResultMessage(`Transaction executed successfully. TxHash: ${res.txHash?.slice(0, 12)}... (New Balance: ${res.newBalance} SOL)`);
      } else {
        setResultMessage(`Transaction proposed (${val} SOL). Exceeds auto-approval limit (${wallet.autoApproveLimitSol} SOL). Sent to Approval Request #${res.approvalRequestId}`);
      }

      setRecipient("");
      setPurpose("");
      if (onRefresh) onRefresh();
    } catch (err: any) {
      setErrorMessage(err?.message || "Solana transaction failed.");
    } finally {
      setTransacting(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 text-white p-5 font-sans text-xs space-y-4 rounded-xl shadow-xs">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-purple-950 border border-purple-800 flex items-center justify-center shrink-0">
            <svg className="w-4 h-4 text-purple-400" viewBox="0 0 24 24" fill="currentColor">
              <path d="M4 18h16v2H4v-2zm2-6h12v2H6v-2zm-2-6h16v2H4V6z" />
            </svg>
          </div>
          <div>
            <h4 className="font-semibold text-slate-100 text-sm">{wallet.cloneName}</h4>
            <p className="text-[11px] text-slate-400 font-mono">{wallet.cloneRole} • {wallet.workEmail || "clone@company"}</p>
          </div>
        </div>

        <button
          onClick={() => setShowTransactModal(!showTransactModal)}
          className="px-3.5 py-1.5 bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs rounded-lg cursor-pointer transition-colors shadow-xs"
        >
          + Propose Tx
        </button>
      </div>

      {/* Wallet Balance & Limits Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/60 p-3.5 border border-slate-800/80 rounded-lg">
        <div>
          <span className="text-[10px] uppercase font-semibold text-slate-500 block">SOL Balance</span>
          <span className="text-base font-bold text-emerald-400 font-mono">{wallet.solBalance} SOL</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-semibold text-slate-500 block">USDC Balance</span>
          <span className="text-base font-bold text-blue-400 font-mono">
            ${wallet.tokens?.find((t) => t.symbol === "USDC")?.balance || 0}
          </span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-semibold text-slate-500 block">Auto-Approval</span>
          <span className="text-sm font-semibold text-purple-300 font-mono">&le; {wallet.autoApproveLimitSol} SOL</span>
        </div>
        <div>
          <span className="text-[10px] uppercase font-semibold text-slate-500 block">Tx Limit</span>
          <span className="text-sm font-semibold text-amber-300 font-mono">{wallet.txLimitSol} SOL</span>
        </div>
      </div>

      {/* Public Key Display */}
      <div className="p-3 bg-slate-950 border border-slate-800 rounded-lg flex items-center justify-between text-[11px] text-slate-300">
        <span className="text-slate-500 font-semibold">Public Address:</span>
        <span className="font-mono text-purple-300 truncate max-w-[280px]">{wallet.address}</span>
        <button
          onClick={() => navigator.clipboard.writeText(wallet.address)}
          className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-[10px] text-slate-300 rounded font-mono cursor-pointer transition-colors"
        >
          Copy
        </button>
      </div>

      {/* Transact Form Modal Overlay / Expandable */}
      {showTransactModal && (
        <form onSubmit={handleTransact} className="p-4 bg-slate-950 border border-purple-900/50 rounded-lg space-y-3">
          <div className="flex items-center justify-between text-purple-300 font-semibold text-xs">
            <span>Propose Transaction ({wallet.cloneName})</span>
            <span className="text-[10px] text-slate-400 font-mono">Policy Enforced</span>
          </div>

          {resultMessage && (
            <div className="p-3 bg-emerald-950/80 border border-emerald-700/80 text-emerald-300 text-xs rounded-lg flex items-center gap-2">
              <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span>{resultMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-rose-950/80 border border-rose-700/80 text-rose-300 text-xs rounded-lg flex items-center gap-2">
              <svg className="w-4 h-4 text-rose-400 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">Recipient Address / Public Key</label>
              <input
                type="text"
                required
                placeholder="e.g. 7xKX...3Fq9"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full h-8 px-2.5 bg-slate-900 border border-slate-700 rounded text-white text-xs outline-none focus:border-purple-500 font-mono"
              />
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">Amount (SOL)</label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max={wallet.solBalance.toString()}
                value={amountSol}
                onChange={(e) => setAmountSol(e.target.value)}
                className="w-full h-8 px-2.5 bg-slate-900 border border-slate-700 rounded text-white text-xs outline-none focus:border-purple-500 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">Business Purpose / Expense Category</label>
            <input
              type="text"
              required
              placeholder="e.g. Approved Vercel hosting bill or campaign budget payout"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full h-8 px-2.5 bg-slate-900 border border-slate-700 rounded text-white text-xs outline-none focus:border-purple-500"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-slate-400 font-mono">
              Transactions &gt; {wallet.autoApproveLimitSol} SOL require founder approval.
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowTransactModal(false)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded cursor-pointer transition-colors"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={transacting}
                className="px-4 py-1 bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold rounded cursor-pointer disabled:opacity-50 transition-colors"
              >
                {transacting ? "Processing..." : "Submit Transaction →"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Recent Transactions List */}
      {wallet.transactions && wallet.transactions.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-slate-800">
          <span className="text-[10px] font-semibold uppercase text-slate-500">Recent Transactions</span>
          <div className="space-y-1.5 max-h-36 overflow-y-auto">
            {wallet.transactions.map((tx, idx) => (
              <div
                key={tx.id || idx}
                className="flex items-center justify-between p-2.5 bg-slate-950/80 border border-slate-800 rounded-lg text-[11px]"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[9px] font-bold rounded-full font-mono ${
                        tx.status === "EXECUTED"
                          ? "bg-emerald-950 text-emerald-400 border border-emerald-800"
                          : "bg-amber-950 text-amber-400 border border-amber-800"
                      }`}
                    >
                      {tx.status}
                    </span>
                    <span className="text-slate-300 font-semibold">{tx.purpose}</span>
                  </div>
                  <span className="text-[10px] text-slate-500 block font-mono">To: {tx.recipient}</span>
                </div>
                <div className="text-right">
                  <span className="font-bold text-amber-400 font-mono">-{tx.amountSol} SOL</span>
                  <span className="block text-[10px] text-slate-500 font-mono">{tx.txHash?.slice(0, 10)}...</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
