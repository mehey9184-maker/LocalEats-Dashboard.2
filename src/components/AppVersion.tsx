import { version } from "../../package.json";
export function AppVersion() {
  return <p className="text-xs font-medium text-on-surface-variant">App version {version}</p>;
}
