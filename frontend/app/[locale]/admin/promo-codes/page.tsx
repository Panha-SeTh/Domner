"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Edit2, Loader2, Save, X, Ticket } from "lucide-react";
import { fetchPromoCodes, createPromoCode, updatePromoCode, deletePromoCode, ApiPromoCode } from "@/app/lib/api";

export default function AdminPromoCodes() {
  const [codes, setCodes] = useState<ApiPromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  
  const [formData, setFormData] = useState({
    code: "",
    discount_percentage: 100,
    count_limit: "" as string | number,
    deadline: ""
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await fetchPromoCodes();
      setCodes(data);
    } catch (err: any) {
      setError(err.message || "Failed to load promo codes");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenModal = (code?: ApiPromoCode) => {
    if (code) {
      setEditingId(code.id);
      setFormData({
        code: code.code,
        discount_percentage: code.discount_percentage,
        count_limit: code.count_limit ?? "",
        deadline: code.deadline ? new Date(code.deadline).toISOString().slice(0, 16) : ""
      });
    } else {
      setEditingId(null);
      setFormData({
        code: "",
        discount_percentage: 100,
        count_limit: "",
        deadline: ""
      });
    }
    setSubmitError("");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.code.trim()) {
      setSubmitError("Code is required");
      return;
    }
    
    setSubmitting(true);
    setSubmitError("");

    const payload = {
      code: formData.code.trim(),
      discount_percentage: Number(formData.discount_percentage),
      count_limit: formData.count_limit === "" ? null : Number(formData.count_limit),
      deadline: formData.deadline ? new Date(formData.deadline).toISOString() : null
    };

    try {
      if (editingId) {
        await updatePromoCode(editingId, payload);
      } else {
        await createPromoCode(payload);
      }
      await loadData();
      setIsModalOpen(false);
    } catch (err: any) {
      setSubmitError(err.message || "Failed to save promo code.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Are you sure you want to delete this promo code?")) return;
    
    try {
      await deletePromoCode(id);
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to delete promo code");
    }
  };

  if (loading && codes.length === 0) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-sky-deep" />
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-display font-extrabold text-blue-ink">Promo Codes</h1>
          <p className="text-sm text-gray-body mt-1">Manage discount codes and free premium coupons.</p>
        </div>
        <button
          onClick={() => handleOpenModal()}
          className="inline-flex items-center gap-2 bg-sky-deep hover:bg-sky-dark text-white px-4 py-2 rounded-lg text-sm font-bold transition-colors"
        >
          <Plus className="w-4 h-4" />
          Create Code
        </button>
      </div>

      {error ? (
        <div className="bg-red-50 text-red-600 p-4 rounded-lg text-sm font-medium">{error}</div>
      ) : (
        <div className="bg-white border border-sky/15 rounded-xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-powder text-blue-ink border-b border-sky/15">
                <tr>
                  <th className="px-5 py-3 font-bold">Code</th>
                  <th className="px-5 py-3 font-bold">Discount</th>
                  <th className="px-5 py-3 font-bold">Usage</th>
                  <th className="px-5 py-3 font-bold">Deadline</th>
                  <th className="px-5 py-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sky/10">
                {codes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-gray-body">
                      No promo codes found. Create one above!
                    </td>
                  </tr>
                ) : (
                  codes.map((code) => (
                    <tr key={code.id} className="hover:bg-sky/5 transition-colors group">
                      <td className="px-5 py-4 font-bold text-sky-deep">
                        <div className="flex items-center gap-2">
                          <Ticket className="w-4 h-4 text-sky/60" />
                          {code.code}
                        </div>
                      </td>
                      <td className="px-5 py-4 font-semibold text-emerald-600">
                        {code.discount_percentage}% OFF
                      </td>
                      <td className="px-5 py-4 text-gray-body">
                        {code.usage_count} {code.count_limit ? `/ ${code.count_limit}` : 'uses'}
                      </td>
                      <td className="px-5 py-4 text-gray-body">
                        {code.deadline ? new Date(code.deadline).toLocaleString() : 'No expiry'}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => handleOpenModal(code)}
                            className="p-1.5 text-gray-body hover:text-blue-ink hover:bg-sky/10 rounded-md transition-colors"
                            aria-label="Edit"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(code.id)}
                            className="p-1.5 text-gray-body hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                            aria-label="Delete"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full border border-sky/20 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-sky/10 bg-powder">
              <h3 className="font-display font-extrabold text-blue-ink">
                {editingId ? "Edit Promo Code" : "Create Promo Code"}
              </h3>
              <button
                onClick={handleCloseModal}
                className="p-1 text-gray-soft hover:text-blue-ink rounded-md transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-blue-ink mb-1">Code Name</label>
                <input
                  type="text"
                  required
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  placeholder="e.g. SUMMER2024"
                  className="w-full px-3 py-2 rounded-lg border border-sky/20 focus:outline-none focus:ring-2 focus:ring-sky-deep bg-white text-sm"
                />
              </div>
              
              <div>
                <label className="block text-xs font-bold text-blue-ink mb-1">Discount Percentage (0-100)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  value={formData.discount_percentage}
                  onChange={(e) => setFormData({ ...formData, discount_percentage: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-lg border border-sky/20 focus:outline-none focus:ring-2 focus:ring-sky-deep bg-white text-sm"
                />
                {formData.discount_percentage === 100 && (
                  <p className="mt-1.5 text-xs text-emerald-600 font-medium">
                    ✦ 100% code — user gets <strong>1 month free Premium</strong> instantly on apply, no payment required.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-blue-ink mb-1">Usage Limit (optional)</label>
                <input
                  type="number"
                  min="1"
                  value={formData.count_limit}
                  onChange={(e) => setFormData({ ...formData, count_limit: e.target.value })}
                  placeholder="Leave empty for unlimited"
                  className="w-full px-3 py-2 rounded-lg border border-sky/20 focus:outline-none focus:ring-2 focus:ring-sky-deep bg-white text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-blue-ink mb-1">Expiry Date (optional)</label>
                <input
                  type="datetime-local"
                  value={formData.deadline}
                  onChange={(e) => setFormData({ ...formData, deadline: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-sky/20 focus:outline-none focus:ring-2 focus:ring-sky-deep bg-white text-sm"
                />
              </div>

              {submitError && <div className="text-red-600 text-xs font-medium">{submitError}</div>}

              <div className="pt-4 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="px-4 py-2 text-sm font-bold text-gray-body hover:text-blue-ink transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-sky-deep hover:bg-sky-dark text-white rounded-lg text-sm font-bold transition-colors disabled:opacity-50"
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
