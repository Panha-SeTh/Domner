"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import { fetchManualPayments, approvePayment, rejectPayment, type ApiManualPayment } from "@/app/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<ApiManualPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);

  useEffect(() => {
    loadPayments();
  }, []);

  const loadPayments = async () => {
    try {
      setLoading(true);
      const data = await fetchManualPayments();
      setPayments(data);
    } catch (error) {
      console.error("Failed to load payments:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (tranId: string) => {
    if (!confirm("Are you sure you want to approve this payment?")) return;
    try {
      await approvePayment(tranId);
      await loadPayments();
    } catch (err) {
      alert("Failed to approve payment");
    }
  };

  const handleReject = async (tranId: string) => {
    if (!confirm("Are you sure you want to reject this payment?")) return;
    try {
      await rejectPayment(tranId);
      await loadPayments();
    } catch (err) {
      alert("Failed to reject payment");
    }
  };

  const viewReceipt = (tranId: string) => {
    setReceiptUrl(`${API_BASE}/payments/${tranId}/receipt`);
  };

  if (loading) {
    return <div className="p-8 text-sky-deep font-bold">Loading payments...</div>;
  }

  return (
    <main className="p-6 md:p-10">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-3xl font-display font-extrabold text-blue-ink mb-2">
          Manual Payments
        </h1>
        <p className="text-gray-body mb-8">
          Review and approve manually submitted receipts.
        </p>

        <div className="bg-white rounded-2xl shadow-sm border border-sky/15 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-powder/50 text-blue-ink font-bold border-b border-sky/15">
                <tr>
                  <th className="px-6 py-4">Transaction ID</th>
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">Date</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4">Bank Ref</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky/10">
                {payments.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-8 text-center text-gray-500">
                      No manual payments found.
                    </td>
                  </tr>
                ) : (
                  payments.map((p) => (
                    <tr key={p.tran_id} className="hover:bg-powder/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-xs text-sky-deep">
                        {p.tran_id}
                      </td>
                      <td className="px-6 py-4">
                        <div className="font-bold text-blue-ink">{p.user_name}</div>
                        <div className="text-xs text-gray-500">{p.user_email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {new Date(p.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 font-bold text-sky-deep">
                        ${p.amount}
                      </td>
                      <td className="px-6 py-4 font-mono text-xs text-gray-500">
                        {p.provider_tran_id || "N/A"}
                      </td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center px-2 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                            p.status === "PENDING_MANUAL"
                              ? "bg-amber-100 text-amber-800"
                              : p.status === "PAID"
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {p.status}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {p.receipt_key && (
                            <button
                              onClick={() => viewReceipt(p.tran_id)}
                              className="text-xs font-bold text-sky-deep hover:underline"
                            >
                              Receipt
                            </button>
                          )}
                          {p.status === "PENDING_MANUAL" && (
                            <>
                              <button
                                onClick={() => handleApprove(p.tran_id)}
                                className="py-1.5 px-3 text-[11px] font-bold bg-sky-deep text-white rounded hover:bg-sky-deep/90 transition-colors"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleReject(p.tran_id)}
                                className="py-1.5 px-3 text-[11px] font-bold border border-red-200 text-red-600 rounded hover:bg-red-50 transition-colors"
                              >
                                Reject
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Receipt Modal */}
      {receiptUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-blue-ink/80 backdrop-blur-sm">
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-sky/15">
              <h3 className="font-bold text-blue-ink">Payment Receipt</h3>
              <button
                onClick={() => setReceiptUrl(null)}
                className="w-8 h-8 flex items-center justify-center rounded-full bg-powder text-gray-500 hover:text-blue-ink transition-colors"
              >
                ✕
              </button>
            </div>
            <div className="p-4 overflow-auto flex justify-center bg-gray-50/50">
              {/* Using native img with credentials to pass cookies for auth */}
              <img
                src={receiptUrl}
                alt="Receipt"
                className="max-w-full h-auto object-contain rounded-lg border border-sky/10"
                crossOrigin="use-credentials"
              />
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
