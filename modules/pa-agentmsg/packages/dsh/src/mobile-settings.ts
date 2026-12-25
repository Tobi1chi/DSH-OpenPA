import type { QuietHours } from "@pa-agentmsg/core";

/** Settings a paired phone may read and change. Writes use the same DSH settings service as the web page. */
export interface MobileSettings {
  read(): Promise<unknown>;
  /** Returns a reason when the change is refused. */
  write(change: Record<string, unknown>): Promise<string | undefined>;
}

export interface SettingsWriter {
  mutate(ns: string, ops: { op: "set"; path: string[]; value: unknown }[]): Promise<void>;
}

interface ModelInfo { provider: string; id: string; name: string }

interface Options {
  entry: string;
  main: string;
  settings(): SettingsWriter | undefined;
  providers(): { id: string; name: string }[];
  models(provider: string): Promise<readonly ModelInfo[]>;
  current(): { provider: string; model: string } | undefined;
  quiet(): QuietHours | undefined;
  dailyCap(): number;
  /** Applies the stored main model, also when the stored value itself did not change. */
  applyModel(): void;
  now?(): number;
  listTimeoutMs?: number;
}

const MAX_QUIET_MS = 24 * 3_600_000;
const notifyLevels = [2, 5, 10];

export function mobileSettings(o: Options): MobileSettings {
  const now = o.now ?? Date.now;

  // One slow or signed-out provider must not hide the others.
  const catalog = async () => {
    const lists = await Promise.all(o.providers().map(async provider => {
      let timer: NodeJS.Timeout | undefined;
      try {
        const models = await Promise.race([
          o.models(provider.id),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), o.listTimeoutMs ?? 4000); }),
        ]);
        return models.map(model => ({ id: provider.id + "/" + model.id, name: model.name || model.id, provider: provider.name || provider.id }));
      } catch {
        return [];
      } finally {
        clearTimeout(timer);
      }
    }));
    return lists.flat();
  };

  return {
    async read() {
      const current = o.current();
      const quiet = o.quiet() ?? { enabled: false, start: "23:30", end: "07:30" };
      const until = Date.parse(quiet.until ?? "");
      return {
        model: { current: current ? current.provider + "/" + current.model : null, options: await catalog() },
        quiet: { enabled: quiet.enabled, start: quiet.start, end: quiet.end, until: until > now() ? new Date(until).toISOString() : null },
        dailyNotifyCap: o.dailyCap(),
      };
    },

    async write(change) {
      const settings = o.settings();
      if (!settings) return "settings-unavailable";
      const keys = Object.keys(change);
      if (keys.length !== 1) return "invalid-change";
      const set = (path: string[], value: unknown) => settings.mutate(o.entry, [{ op: "set", path, value }]);

      if (typeof change.model === "string") {
        if (!(await catalog()).some(model => model.id === change.model)) return "unknown-model";
        await set(["roleModels", o.main], change.model);
        o.applyModel();
        return;
      }
      if (typeof change.quietMinutes === "number") {
        const ms = change.quietMinutes * 60_000;
        if (!(ms >= 0 && ms <= MAX_QUIET_MS)) return "invalid-duration";
        await set(["quietHours", "until"], ms ? new Date(now() + ms).toISOString() : "");
        return;
      }
      if (typeof change.quietDaily === "boolean") {
        await set(["quietHours", "enabled"], change.quietDaily);
        return;
      }
      if (typeof change.dailyNotifyCap === "number") {
        if (!notifyLevels.includes(change.dailyNotifyCap)) return "invalid-level";
        await set(["limits", "dailyNotifyCap"], change.dailyNotifyCap);
        return;
      }
      return "invalid-change";
    },
  };
}
