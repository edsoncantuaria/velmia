import { createSignal, Show } from "solid-js";
import { post, put } from "./api";
import { tr } from "./lang";
import { Tabs } from "./tabs";
import type { Notify } from "./types";
import { Modal, useBusy } from "./ui";

/** Minha conta: nome, nome da clínica e troca de senha. */
export function AccountModal(props: {
  name: string;
  clinicName: string;
  email: string;
  notify: Notify;
  onSaved: () => Promise<void>;
  onClose: () => void;
}) {
  const [profile, setProfile] = createSignal({ name: props.name, clinicName: props.clinicName });
  const [secret, setSecret] = createSignal({ currentPassword: "", password: "" });
  const [tab, setTab] = createSignal<"profile" | "password">("profile");
  const [saving, guard] = useBusy();
  const saveProfile = guard(async () => {
    try {
      await put("/api/me", profile());
      await props.onSaved();
      props.notify(tr("Conta atualizada.", "Account updated.", "Cuenta actualizada."));
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
  const savePassword = guard(async () => {
    try {
      await post("/api/me/password", secret());
      setSecret({ currentPassword: "", password: "" });
      props.notify(tr("Senha trocada.", "Password updated.", "Contraseña cambiada."));
    } catch (e) {
      props.notify((e as Error).message, true);
    }
  });
  return (
    <Modal heading={tr("Minha conta", "My account", "Mi cuenta")} onClose={props.onClose}>
      <p class="muted">{props.email}</p>
      <Tabs
        label={tr("Minha conta", "My account", "Mi cuenta")}
        items={[
          { key: "profile", label: tr("Dados", "Details", "Datos") },
          { key: "password", label: tr("Senha", "Password", "Contraseña") },
        ]}
        active={tab()}
        onChange={setTab}
      >
        <Show when={tab() === "profile"}>
          <div class="form-grid">
            <label class="field">
              <span>{tr("Seu nome", "Your name", "Su nombre")}</span>
              <input
                value={profile().name}
                onInput={(e) => setProfile({ ...profile(), name: e.currentTarget.value })}
              />
            </label>
            <label class="field">
              <span>{tr("Nome da clínica", "Clinic name", "Nombre de la clínica")}</span>
              <input
                value={profile().clinicName}
                onInput={(e) => setProfile({ ...profile(), clinicName: e.currentTarget.value })}
              />
            </label>
          </div>
          <div class="modal-actions">
            <span class="spacer" />
            <button type="button" class="btn primary" disabled={saving()} onClick={saveProfile}>
              {tr("Salvar dados", "Save details", "Guardar datos")}
            </button>
          </div>
        </Show>
        <Show when={tab() === "password"}>
          <div class="form-grid">
            <label class="field">
              <span>{tr("Senha atual", "Current password", "Contraseña actual")}</span>
              <input
                type="password"
                autocomplete="current-password"
                value={secret().currentPassword}
                onInput={(e) => setSecret({ ...secret(), currentPassword: e.currentTarget.value })}
              />
            </label>
            <label class="field">
              <span>{tr("Nova senha (mínimo 8)", "New password (min. 8)", "Nueva contraseña (mín. 8)")}</span>
              <input
                type="password"
                autocomplete="new-password"
                value={secret().password}
                onInput={(e) => setSecret({ ...secret(), password: e.currentTarget.value })}
              />
            </label>
          </div>
          <div class="modal-actions">
            <span class="spacer" />
            <button type="button" class="btn outline" disabled={saving()} onClick={savePassword}>
              {tr("Trocar senha", "Change password", "Cambiar contraseña")}
            </button>
          </div>
        </Show>
      </Tabs>
    </Modal>
  );
}
