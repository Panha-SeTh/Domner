"use client";

import { useEffect, useState } from "react";
import { fetchSettings, updateSetting } from "@/app/lib/api";
import { PageHeader, Loading, ErrorBox, Toast } from "../ui";

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await fetchSettings();
      setSettings(data);
    } catch (err: any) {
      setError(err.message || "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleToggle = async (key: string, currentValue: boolean) => {
    // Optimistic UI update for immediate visual feedback
    setSettings(prev => ({ ...prev, [key]: !currentValue }));
    
    try {
      await updateSetting(key, !currentValue);
      showToast(`Setting ${key} is now ${!currentValue ? 'enabled' : 'disabled'}`);
    } catch (err: any) {
      // Revert if API fails
      setSettings(prev => ({ ...prev, [key]: currentValue }));
      setError(err.message || `Failed to update ${key}`);
    }
  };

  const SETTING_LABELS: Record<string, { label: string, desc: string }> = {
    free_premium_on_signup: {
      label: "Free Premium on Sign Up",
      desc: "Automatically grants 1 month of premium access to newly registered users."
    }
  };

  return (
    <div className="space-y-8 max-w-3xl mx-auto pb-12">
      {toast && <Toast message={toast} />}
      
      <PageHeader
        title="Global Settings"
        description="Manage system-wide configuration and feature toggles."
      />

      {error && <ErrorBox message={error} onRetry={loadSettings} />}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loading label="Loading configuration..." />
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {Object.keys(SETTING_LABELS).length === 0 && (
              <div className="p-8 text-center text-gray-500">
                No settings configurations found.
              </div>
            )}
            
            {Object.entries(SETTING_LABELS).map(([key, info]) => {
              const isActive = settings[key] || false;
              
              return (
                <div 
                  key={key} 
                  className="flex items-center justify-between p-6 sm:px-8 transition-colors hover:bg-gray-50/50"
                >
                  <div className="pr-8">
                    <h3 className="text-sm font-medium text-gray-900">
                      {info.label}
                    </h3>
                    <p className="text-sm text-gray-500 mt-1">
                      {info.desc}
                    </p>
                  </div>
                  
                  <button
                    onClick={() => handleToggle(key, isActive)}
                    className={`relative inline-flex h-6 w-11 flex-shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      isActive ? 'bg-emerald-500' : 'bg-gray-200'
                    }`}
                    role="switch"
                    aria-checked={isActive}
                  >
                    <span className="sr-only">Toggle {info.label}</span>
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        isActive ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
