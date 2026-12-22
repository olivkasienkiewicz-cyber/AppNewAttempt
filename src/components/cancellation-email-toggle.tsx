'use client';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

// On/off switch for "session cancelled" emails. Saves as soon as it's tapped.
export function CancellationEmailToggle({
  scope,
  description,
}: {
  scope: 'tutor' | 'admin';
  description: string;
}) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/notification-settings')
      .then(async (res) => {
        if (!res.ok) throw new Error('load_failed');
        const data = (await res.json()) as { tutor: boolean; admin: boolean };
        if (active) setEnabled(data[scope]);
      })
      .catch((err) => console.error('Failed to load notification settings:', err));
    return () => { active = false; };
  }, [scope]);

  const toggle = async () => {
    if (enabled === null) return;
    const next = !enabled;
    setEnabled(next);
    setSaving(true);
    try {
      const res = await fetch('/api/notification-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, enabled: next }),
      });
      if (!res.ok) throw new Error('save_failed');
      toast.success(next ? 'Cancellation emails on' : 'Cancellation emails off');
    } catch {
      setEnabled(!next);
      toast.error("Couldn't save that — try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mb-6 flex items-center justify-between gap-4 rounded-lg border border-border bg-card px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground">Cancelled session emails</p>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={enabled ?? false}
        aria-label="Cancelled session emails"
        disabled={enabled === null || saving}
        onClick={() => void toggle()}
        className="-my-2 inline-flex h-11 shrink-0 items-center disabled:opacity-50"
      >
        <span className={`flex h-6 w-11 items-center rounded-full p-0.5 transition-colors ${enabled ? 'bg-[#16B8A7]' : 'bg-muted-foreground/30'}`}>
          <span className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : ''}`} />
        </span>
      </button>
    </div>
  );
}
