// Preferencias del hogar para pedir el menú a una IA.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { saveMenuPreferences } from "../../../api/menuV2";
import { errorMessage, menuKeys } from "./keys";

// Preferencias fijas del hogar (se guardan para todos los miembros y dispositivos).
export function PreferencesEditor({ homeId, value = "", isOnline, compact = false }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState(value);
  const [saved, setSaved] = useState(value);
  const mutation = useMutation({
    mutationFn: () => saveMenuPreferences(homeId, text),
    onSuccess: (response) => {
      setSaved(response.preferences);
      setText(response.preferences);
      queryClient.setQueryData(menuKeys.setup(homeId), (current) => (current ? { ...current, preferences: response.preferences } : current));
      toast.success("Preferencias guardadas para todo el hogar");
    },
    onError: (error) => toast.error(errorMessage(error)),
  });
  const changed = text.trim() !== (saved || "").trim();
  return (
    <div className="mn-preferences">
      <label className="mn-field">{compact ? null : "Preferencias para la IA"}
        <textarea
          aria-label={compact ? "Preferencias para la IA" : undefined}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={compact ? 3 : 4}
          maxLength={1000}
          placeholder={"Ej.: sin picante; pescado dos veces por semana; cenas ligeras entre semana; a Leo no le gustan las setas."}
        />
      </label>
      <div className="mn-preferences-actions">
        <span className="mn-help">Se guardan para todo el hogar.</span>
        <button type="button" className="mn-secondary" onClick={() => mutation.mutate()} disabled={!isOnline || !changed || mutation.isPending}>
          {mutation.isPending ? "Guardando…" : changed ? "Guardar" : "Guardadas"}
        </button>
      </div>
    </div>
  );
}
