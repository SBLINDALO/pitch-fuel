"use client";

import { useRef, useState } from "react";
import { Download, Upload } from "lucide-react";
import { parseImportedState, serializeState } from "@/lib/storage";
import type { AppState } from "@/types";

interface BackupPanelProps {
  state: AppState;
  onImport: (state: AppState) => void;
}

/**
 * JSON backup export/import. Import is validated before anything is
 * replaced: a malformed file shows an error and leaves current data
 * untouched.
 */
export default function BackupPanel({ state, onImport }: BackupPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  function handleExport() {
    const blob = new Blob([serializeState(state)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "pitch-fuel-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    setMessage({ kind: "success", text: "Backup esportato." });
  }

  async function handleImportFile(file: File) {
    try {
      const text = await file.text();
      const imported = parseImportedState(text);
      onImport(imported);
      setMessage({
        kind: "success",
        text: `Backup importato: ${imported.dailyLogs.length} giornate ripristinate.`,
      });
    } catch (error) {
      setMessage({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Import non riuscito: file non leggibile.",
      });
    }
  }

  return (
    <div className="space-y-3">
      <p className="text-sm leading-relaxed text-slate-600">
        I dati vivono solo in questo browser. Esporta regolarmente un backup
        JSON: ti serve per cambiare telefono o recuperare i dati se il
        browser viene ripulito.
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleExport}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          <Download className="h-4 w-4" aria-hidden />
          Esporta backup
        </button>
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <Upload className="h-4 w-4" aria-hidden />
          Importa backup
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Seleziona file di backup JSON"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) void handleImportFile(file);
            event.target.value = "";
          }}
        />
      </div>
      {message !== null && (
        <p
          role={message.kind === "error" ? "alert" : "status"}
          className={`text-sm font-medium ${
            message.kind === "error" ? "text-red-600" : "text-emerald-700"
          }`}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
